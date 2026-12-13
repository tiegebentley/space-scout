import "server-only";
// Trial lifecycle emails, sent by the daily cron (/api/cron/trial-emails):
//   "soon"  about 3 days before a player's free trial ends
//   "ended" within 3 days after it ended, if they haven't subscribed
//   "missed" about a week after it ended: the lessons released since, and the free lesson of the week
// Each is sent once per trial end date; what was sent is remembered in the
// user's app_metadata.trial_emails (keyed by kind + trial end, so an extended
// trial gets fresh reminders).
import { Resend } from "resend";

const APP = process.env.NEXT_PUBLIC_APP_URL || "https://app.thesocceriqlab.com";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" });

export type TrialEmailKind = "soon" | "ended" | "missed";
export interface TrialNews { newTitles: string[]; free: { id: string; title: string } | null }

function greeting(name: string | null | undefined, email: string) {
  const n = (name || "").trim();
  const local = email.split("@")[0];
  if (!n || n.toLowerCase() === local.toLowerCase() || /\d{2,}|[._]/.test(n)) return "Hi there,";
  return `Hi ${esc(n.split(/\s+/)[0])},`;
}

export interface TrialOffer { code: string | null; feedbackDone: boolean }

function offerParas(kind: TrialEmailKind, day: string, o?: TrialOffer): string[] {
  if (!o) return [];
  if (o.feedbackDone && o.code) return [
    "Thank you for sending us feedback. As promised, you've earned the <b>founding-member price</b>: the yearly plan for <b>$49.99</b> instead of $79.99, for as long as you stay subscribed.",
    `Choose the yearly plan and enter this code at checkout: <b style="font-size:17px;letter-spacing:1px;">${esc(o.code)}</b>`,
  ];
  if (o.feedbackDone) return [
    "Thank you for sending us feedback. As promised, you've earned the <b>founding-member price</b>: the yearly plan for <b>$49.99</b> instead of $79.99. Just reply to this email and I'll set it up for you.",
  ];
  return [kind === "soon"
    ? `Before ${esc(day)}, you can still earn the founding-member price ($49.99 a year instead of $79.99) by filling in our short <a href="${APP}/feedback" style="color:#2E6FE0;font-weight:bold;">feedback form</a>. Leave an honest review there too and we'll add a free month.`
    : `It's not too late to earn the founding-member price ($49.99 a year instead of $79.99): fill in our short <a href="${APP}/feedback" style="color:#2E6FE0;font-weight:bold;">feedback form</a> and we'll email you a code.`];
}

function render(kind: TrialEmailKind, name: string | null | undefined, email: string, trialEnds: string, offer?: TrialOffer, news?: TrialNews) {
  const day = fmtDay(trialEnds);
  const n = news?.newTitles.length ?? 0;
  const subject = kind === "soon" ? `Your Soccer IQ Lab trial ends ${day}`
    : kind === "missed" ? (n ? `${n} new lesson${n === 1 ? "" : "s"} since your trial ended` : "A free lesson for you this week")
    : "Your Soccer IQ Lab trial has ended";
  const paras = kind === "missed"
    ? [
        n ? `Since your trial ended, we've added ${n} new lesson${n === 1 ? "" : "s"} to Soccer IQ Lab:` : "We're adding new lessons every week.",
        ...(n ? [news!.newTitles.slice(0, 8).map((t) => `• ${esc(t)}`).join("<br>") + (n > 8 ? `<br>• …and ${n - 8} more` : "")] : []),
        ...(news?.free ? [`Our newest one, <b>${esc(news.free.title)}</b>, is free for you this week, no subscription needed: <a href="${APP}/learn/${esc(news.free.id)}" style="color:#2E6FE0;font-weight:bold;">play it here</a>.`] : []),
        "Your progress is still saved. Pick a plan and everything opens back up: $7.99 a month, or $79.99 a year.",
        ...offerParas("ended", day, offer),
      ]
    : kind === "soon"
    ? [
        `Your free trial of Soccer IQ Lab ends on <b>${esc(day)}</b>.`,
        "If you'd like to keep going, pick a plan before then and nothing changes: your lessons, games and progress all carry on.",
        "It's $7.99 a month, or $79.99 a year, which works out to about two months free.",
        ...offerParas(kind, day, offer),
        "If you don't subscribe, you don't need to do anything. You won't be charged, and your progress stays saved in case you come back later.",
      ]
    : [
        `Your free trial of Soccer IQ Lab ended on ${esc(day)}.`,
        "Your progress is saved. Pick a plan and you'll be right back where you left off.",
        "It's $7.99 a month, or $79.99 a year, which works out to about two months free.",
        ...offerParas(kind, day, offer),
        "If Soccer IQ Lab wasn't for you, I'd really like to know why. Just reply and tell me. It helps a lot.",
      ];
  const button = kind === "soon" ? "Choose a plan →" : kind === "missed" ? "See the plans →" : "Pick up where you left off →";
  const html = `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#E6F5EA;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#16241c;">
  <tr><td style="background:#1F6E3D;padding:20px 28px;color:#ffffff;font-size:21px;font-weight:bold;">⚽ Soccer IQ Lab</td></tr>
  <tr><td style="padding:26px 28px;font-size:15px;line-height:1.6;">
    <p style="margin:0 0 14px;">${greeting(name, email)}</p>
    ${paras.map((p) => `<p style="margin:0 0 14px;">${p}</p>`).join("\n    ")}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;"><tr><td style="background:#2E6FE0;border-radius:12px;">
      <a href="${APP}/subscribe" style="display:inline-block;padding:13px 26px;color:#ffffff;font-weight:bold;font-size:16px;text-decoration:none;">${button}</a>
    </td></tr></table>
    <p style="margin:0;">Thanks,<br><b>Marcus</b><br><span style="color:#5d6f63;font-size:14px;">Founder, Soccer IQ Lab</span></p>
  </td></tr>
  <tr><td style="padding:14px 28px 22px;font-size:11.5px;line-height:1.6;color:#5d6f63;border-top:1px solid #e5ece3;">
    You're getting this because you have a Soccer IQ Lab account (${esc(email)}) on a free trial.
  </td></tr>
</table></body></html>`;
  const text = [greeting(name, email).replace(/&#39;/g, "'"), "", ...paras.map((p) => p.replace(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g, "$2 ($1)").replace(/<[^>]+>/g, "").replace(/&#39;/g, "'") + "\n"),
    `${button.replace(" →", "")}: ${APP}/subscribe`, "", "Thanks,", "Marcus", "Founder, Soccer IQ Lab"].join("\n");
  return { subject, html, text };
}

export async function sendTrialEmail(kind: TrialEmailKind, to: string, name: string | null | undefined, trialEnds: string, offer?: TrialOffer, news?: TrialNews): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.error("[trial-emails] RESEND_API_KEY not configured"); return false; }
  const from = process.env.RESEND_FROM_EMAIL || "noreply@thesocceriqlab.com";
  const { subject, html, text } = render(kind, name, to, trialEnds, offer, news);
  const reply = process.env.SUPPORT_REPLY_TO;
  const { error } = await new Resend(key).emails.send({
    from: `Marcus at Soccer IQ Lab <${from}>`, to, subject, html, text, ...(reply ? { replyTo: reply } : {}),
  });
  if (error) { console.error("[trial-emails]", to, error.message); return false; }
  return true;
}
