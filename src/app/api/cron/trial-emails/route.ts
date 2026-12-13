// Daily trial reminder emails (Vercel Cron → vercel.json), protected by CRON_SECRET.
// GET ?dry=1 lists who would be emailed without sending.
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor } from "@/lib/billing";
import { sendTrialEmail, type TrialEmailKind, type TrialNews } from "@/lib/trialEmails";
import { freeLessonId, releasedSince, type ReleaseInfo } from "@/lib/freeLesson";
import { LESSONS } from "@/data/lessons";
import { foundingCodeFor } from "@/lib/foundingOffer";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const DAY = 864e5;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const admin = getSupabaseAdmin();
  const { data: profs, error } = await admin.from("profiles").select("id, role, comped, display_name, trial_ends_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = Date.now();
  const { data: setRow } = await admin.from("custom_lessons").select("data").eq("id", "settings:courses").maybeSingle();
  const rel = (setRow?.data ?? null) as ReleaseInfo | null;
  const title = (id: string) => LESSONS[id]?.title ?? id;
  const results: { email: string; kind: TrialEmailKind; ends: string; sent: boolean; feedbackDone: boolean }[] = [];
  for (const p of profs ?? []) {
    if (p.role !== "player" || p.comped || !p.trial_ends_at) continue;
    const left = (new Date(p.trial_ends_at).getTime() - now) / DAY;
    const kind: TrialEmailKind | null = left > 0 && left <= 3.5 ? "soon" : left <= 0 && left > -3 ? "ended" : left <= -6.5 && left > -10 ? "missed" : null;
    if (!kind) continue;
    const access = await accessFor(p.id);
    if (access.status !== (kind === "soon" ? "trial" : "expired")) continue; // subscribed, on a team plan, etc.
    let news: TrialNews | undefined;
    if (kind === "missed") {
      const endDay = new Date(p.trial_ends_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
      const fid = freeLessonId(rel);
      news = { newTitles: releasedSince(rel, endDay).map(title), free: fid ? { id: fid, title: title(fid) } : null };
    }

    const { data: u } = await admin.auth.admin.getUserById(p.id);
    const user = u.user;
    if (!user?.email || user.email.endsWith(".test")) continue;
    if ((user.app_metadata ?? {}).email_opt_out) continue; // asked us to stop emailing them
    const log = ((user.app_metadata ?? {}).trial_emails ?? {}) as Record<string, string>;
    const key = `${kind}:${p.trial_ends_at}`;
    if (log[key]) continue;

    const feedbackDone = !!((user.app_metadata ?? {}).siq ?? {}).feedback_at;
    let sent = false;
    if (!dry) {
      const code = feedbackDone ? await foundingCodeFor(p.id) : null;
      sent = await sendTrialEmail(kind, user.email, p.display_name, p.trial_ends_at, { code, feedbackDone }, news);
      if (sent) {
        await admin.auth.admin.updateUserById(p.id, {
          app_metadata: { ...(user.app_metadata ?? {}), trial_emails: { ...log, [key]: new Date().toISOString() } },
        });
      }
      await new Promise((r) => setTimeout(r, 600)); // Resend rate limit
    }
    results.push({ email: user.email, kind, ends: p.trial_ends_at, sent, feedbackDone });
  }
  return NextResponse.json({ dry, count: results.length, results });
}
