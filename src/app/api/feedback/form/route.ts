// Founding-member feedback form and in-app review.
//   GET  → { feedbackAt, reviewAt, reviewRewarded, foundingCode, trialEndsAt, status }
//   POST → { kind: "form", answers }                          the feedback form (any time)
//        → { kind: "review", rating, text, share? }           a review; first one adds 30 free days
// Rewards never depend on what people say: the form earns the founding price
// (code sent with the trial-end email), a review earns a free month whatever
// the rating. Everything is saved via feedbackStore and emailed to FEEDBACK_TO_EMAIL.
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor } from "@/lib/billing";
import { FORM_QUESTIONS, RELATIONS } from "@/lib/feedbackQuestions";
import { saveEntry, getSiqMeta, setSiqMeta, type ShareInfo } from "@/lib/feedbackStore";

export const dynamic = "force-dynamic";
const DAY = 864e5;
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");


async function me() {
  const supabase = await getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function GET() {
  const user = await me();
  if (!user) return bad("Not signed in", 401);
  const [meta, access] = await Promise.all([getSiqMeta(user.id), accessFor(user.id)]);
  return NextResponse.json({
    feedbackAt: meta.feedback_at ?? null, reviewAt: meta.review_at ?? null, reviewRewarded: !!meta.review_reward_at,
    foundingCode: meta.founding_code ?? null, trialEndsAt: access.trial_ends_at ?? null, status: access.status,
  });
}

async function notify(subject: string, rows: [string, string][], replyTo?: string) {
  const key = process.env.RESEND_API_KEY, to = process.env.FEEDBACK_TO_EMAIL;
  if (!key || !to) return;
  const from = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const html = `<div style="font-family:system-ui,Arial,sans-serif;max-width:600px"><h2 style="margin:0 0 12px">${esc(subject)}</h2>${rows
    .map(([q, a]) => `<p style="margin:12px 0 2px;color:#5d6f63;font-size:13px">${esc(q)}</p><div style="white-space:pre-wrap;padding:8px 12px;background:#f3f7f1;border-radius:6px">${esc(a || "—")}</div>`)
    .join("")}</div>`;
  const text = [subject, "", ...rows.map(([q, a]) => `${q}\n${a || "—"}\n`)].join("\n");
  const { error } = await new Resend(key).emails.send({ from: `Soccer IQ Lab <${from}>`, to, subject, html, text, ...(replyTo ? { replyTo } : {}) });
  if (error) console.error("[feedback/form] email", error.message);
}

export async function POST(req: Request) {
  const user = await me();
  if (!user) return bad("Not signed in", 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Bad request");
  const admin = getSupabaseAdmin();
  const { data: prof } = await admin.from("profiles").select("display_name, trial_ends_at").eq("id", user.id).single();
  const name = prof?.display_name ?? null;
  const now = new Date().toISOString();
  const meta = await getSiqMeta(user.id);
  const who = `${name || "Someone"} (${user.email ?? "no email"})`;

  if (body.kind === "form") {
    const raw = (body.answers ?? {}) as Record<string, unknown>;
    const answers: Record<string, string> = {};
    for (const k of Object.keys(FORM_QUESTIONS)) answers[k] = clip(raw[k], 2000);
    if (!answers.best && !answers.confusing && !answers.next) return bad("Please answer at least one of the main questions");
    await saveEntry({ kind: "form", createdAt: now, userId: user.id, email: user.email ?? null, name, answers });
    if (!meta.feedback_at) await setSiqMeta(user.id, { feedback_at: now });
    await notify(`Trial feedback from ${who}`, Object.entries(FORM_QUESTIONS).map(([k, q]) => [q, answers[k]]), user.email);
    return NextResponse.json({ ok: true, first: !meta.feedback_at });
  }

  if (body.kind === "review") {
    const rating = Number(body.rating);
    const text = clip(body.text, 1500);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad("Pick a star rating");
    if (text.length < 20) return bad("Please write at least a sentence or two");
    const s = (body.share ?? {}) as Record<string, unknown>;
    let share: ShareInfo | undefined;
    if (s.ok === true) {
      const first = clip(s.displayName, 40).split(/\s+/)[0] ?? "";
      const relation = RELATIONS.includes(String(s.relation)) ? String(s.relation) : "Parent";
      if (s.adultOk !== true) return bad("To share a review publicly, a parent or guardian (or someone 18+) needs to tick the permission box");
      share = { ok: true, displayName: first || (relation === "Coach" ? "A coach" : "A parent"), relation, ageGroup: clip(s.ageGroup, 12) || undefined };
    }
    await saveEntry({ kind: "review", createdAt: now, userId: user.id, email: user.email ?? null, name, rating, answers: { review: text }, share, published: false });

    // Reward: +30 days, once, whatever the rating.
    let rewarded = false, newTrialEnd: string | null = null, note = "";
    if (!meta.review_reward_at) {
      const access = await accessFor(user.id);
      if (access.status === "trial" || access.status === "expired") {
        const base = Math.max(Date.now(), prof?.trial_ends_at ? new Date(prof.trial_ends_at).getTime() : 0);
        newTrialEnd = new Date(base + 30 * DAY).toISOString();
        const { error } = await admin.from("profiles").update({ trial_ends_at: newTrialEnd }).eq("id", user.id);
        if (error) console.error("[feedback/form] extend", error.message);
        else rewarded = true;
      } else {
        note = `Not on a trial (${access.status}) — give their free month by hand.`;
      }
      await setSiqMeta(user.id, { review_at: now, ...(rewarded ? { review_reward_at: now } : {}) });
    } else {
      await setSiqMeta(user.id, { review_at: now });
    }
    await notify(`New review (${rating}/5) from ${who}`, [
      ["Rating", "★".repeat(rating) + "☆".repeat(5 - rating)], ["Review", text],
      ["OK to publish?", share ? `Yes — as "${share.displayName}, ${share.relation}${share.ageGroup ? ` (${share.ageGroup})` : ""}"` : "No, private"],
      ["Reward", rewarded ? `+30 days, trial now ends ${newTrialEnd?.slice(0, 10)}` : note || "Already given for an earlier review"],
    ], user.email);
    return NextResponse.json({ ok: true, rewarded, newTrialEnd });
  }
  return bad("Unknown kind");
}
