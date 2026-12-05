// "Talk to a person": sends a support message to Marcus and an acknowledgement
// to the sender saying when to expect a reply (based on support hours).
//   POST { name, email, message, page? } → { ok, open, nextOpen }
// Public (the Help Center and website chat work without signing in); a signed-in
// user's account email is used instead of the typed one. Light per-IP rate limit.
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getSupabaseServer } from "@/lib/supabase/server";
import { saveEntry } from "@/lib/feedbackStore";
import { SUPPORT_EMAIL } from "@/data/help/articles";
import { supportOpen, nextOpenLabel, SUPPORT_HOURS_LABEL } from "@/lib/supportHours";

export const dynamic = "force-dynamic";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), arr = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  arr.push(now); hits.set(ip, arr); if (hits.size > 5000) hits.clear();
  return arr.length > 6;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (limited(ip)) return NextResponse.json({ error: "Too many messages. Please email us instead." }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const message = String(b.message ?? "").trim().slice(0, 3000);
  const name = String(b.name ?? "").trim().slice(0, 80);
  let email = String(b.email ?? "").trim().slice(0, 200);
  const page = String(b.page ?? "").slice(0, 200);
  let userId = "anon";
  try {
    const { data: { user } } = await (await getSupabaseServer()).auth.getUser();
    if (user?.email) { email = user.email; userId = user.id; }
  } catch { /* not signed in */ }
  if (message.length < 5) return NextResponse.json({ error: "Please tell us a bit more." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Please enter your email so we can reply." }, { status: 400 });

  const open = supportOpen(), nextOpen = nextOpenLabel();
  await saveEntry({ kind: "support", createdAt: new Date().toISOString(), userId, email, name: name || null, answers: { message, page } })
    .catch((e) => console.error("[support] save", e.message));

  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || "noreply@thesocceriqlab.com";
  if (!key) return NextResponse.json({ error: "Messaging isn't available right now. Please email " + SUPPORT_EMAIL }, { status: 500 });
  const resend = new Resend(key);
  const who = name || email;
  const toMarcus = await resend.emails.send({
    from: `Soccer IQ Lab Support <${from}>`, to: process.env.SUPPORT_TO_EMAIL || SUPPORT_EMAIL, replyTo: email,
    subject: `[Support${open ? " · LIVE" : ""}] ${who}: ${message.slice(0, 60)}`,
    text: `From: ${who} <${email}>${userId !== "anon" ? " (signed in)" : ""}\nPage: ${page || "—"}\n\n${message}\n\nReply to this email to answer them directly.`,
    html: `<div style="font-family:system-ui,Arial,sans-serif;max-width:600px"><p style="color:#5d6f63">From <b>${esc(who)}</b> &lt;${esc(email)}&gt;${userId !== "anon" ? " (signed in)" : ""}<br>Page: ${esc(page || "—")}</p><div style="white-space:pre-wrap;padding:12px 16px;background:#f3f7f1;border-radius:8px">${esc(message)}</div><p style="color:#5d6f63;font-size:13px">Reply to this email to answer them directly.</p></div>`,
  });
  if (toMarcus.error) {
    console.error("[support] notify", toMarcus.error.message);
    return NextResponse.json({ error: "We couldn't send that. Please email " + SUPPORT_EMAIL }, { status: 502 });
  }
  const when = open ? "I'm online now, so you should hear back from me shortly." : `I'm offline right now. I'll reply when I'm back, ${nextOpen}.`;
  await resend.emails.send({
    from: `Marcus at Soccer IQ Lab <${SUPPORT_EMAIL}>`, to: email, replyTo: SUPPORT_EMAIL,
    subject: "We got your message",
    text: `Hi${name ? " " + name.split(/\s+/)[0] : ""},\n\nThanks for getting in touch. ${when}\n\nMy support hours are ${SUPPORT_HOURS_LABEL}. If you think of anything else, just reply to this email.\n\nYour message:\n${message}\n\nMarcus\nFounder, Soccer IQ Lab`,
  }).catch(() => {});
  return NextResponse.json({ ok: true, open, nextOpen });
}
