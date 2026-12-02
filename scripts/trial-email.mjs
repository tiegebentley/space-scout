// "Your free trial starts today" email for accounts created before billing launched.
//
//   node scripts/trial-email.mjs --test you@example.com [more@example.com]   send test copies
//   node scripts/trial-email.mjs --list                                      show who would get it
//   node scripts/trial-email.mjs --send-all --yes                            send to everyone on the list
//
// Sends through Resend from RESEND_FROM_EMAIL. --send-all records who was emailed
// in scripts/.trial-email-sent.json so nobody gets it twice.
import fs from "fs";

const env = Object.fromEntries(fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")
  .filter((l) => l.includes("=") && !l.startsWith("#"))
  .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const APP = "https://app.thesocceriqlab.com";
const FROM = `Soccer IQ Lab <${env.RESEND_FROM_EMAIL}>`;
const REPLY_TO = process.env.REPLY_TO || "";          // set before the real send
const POSTAL = process.env.POSTAL_ADDRESS || "";      // required by US law (CAN-SPAM) for the real send
const SENT_LOG = new URL("./.trial-email-sent.json", import.meta.url);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });

// A display name that's just the email's local part ("jparker621") reads badly — greet generically.
function greeting(name, email) {
  const n = (name || "").trim();
  const local = (email || "").split("@")[0];
  if (!n || n.toLowerCase() === local.toLowerCase() || /\d{2,}|[._]/.test(n)) return "Hi there,";
  return `Hi ${esc(n.split(/\s+/)[0])},`;
}

function render({ name, email, trialEnds }) {
  const ends = fmtDate(trialEnds);
  const subject = "Your free Soccer IQ Lab trial starts today ⚽";
  const preheader = "14 days of full access — new rondos, smoother games and 9 courses. No card needed.";
  const footerAddr = POSTAL ? esc(POSTAL) : `<span style="background:#fff3cd;color:#8a5a00;padding:1px 4px;border-radius:3px;">[Your mailing address goes here — required before sending to customers]</span>`;
  const unsub = REPLY_TO
    ? `Don't want these emails? <a href="mailto:${esc(REPLY_TO)}?subject=Unsubscribe" style="color:#5d6f63;">Unsubscribe</a>.`
    : `<span style="background:#fff3cd;color:#8a5a00;padding:1px 4px;border-radius:3px;">[Unsubscribe link goes here]</span>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#E6F5EA;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E6F5EA;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#16241c;">
  <tr><td style="background:#1F6E3D;padding:22px 28px;color:#ffffff;">
    <div style="font-size:22px;font-weight:bold;">⚽ Soccer IQ Lab</div>
    <div style="font-size:13px;opacity:.85;margin-top:2px;">Train your soccer brain</div>
  </td></tr>
  <tr><td style="padding:28px;font-size:15px;line-height:1.6;">
    <p style="margin:0 0 14px;">${greeting(name, email)}</p>
    <p style="margin:0 0 14px;">Thanks for signing up for Soccer IQ Lab. We've spent the last few weeks making it a lot better, and <b>your 14-day free trial starts today</b>, so you get to try all of it.</p>
    <p style="margin:18px 0 8px;font-weight:bold;">What's new</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5;">
      <tr><td style="padding:4px 10px 4px 0;vertical-align:top;">🔺</td><td style="padding:4px 0;"><b>Rondos &amp; small-sided games</b>: 3v1, 4v2, neutrals and bumpers, or build your own.</td></tr>
      <tr><td style="padding:4px 10px 4px 0;vertical-align:top;">🎮</td><td style="padding:4px 0;"><b>Smoother live games</b>: players move and react like the real thing.</td></tr>
      <tr><td style="padding:4px 10px 4px 0;vertical-align:top;">📚</td><td style="padding:4px 0;"><b>9 courses, 54 lessons</b>: wingers, the #10, the #6, the #9, 3v3 basics, 7v7 and more.</td></tr>
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#2E6FE0;border-radius:12px;">
      <a href="${APP}/" style="display:inline-block;padding:14px 28px;color:#ffffff;font-weight:bold;font-size:16px;text-decoration:none;">Start training →</a>
    </td></tr></table>
    <div style="background:#F3F7F2;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.55;">
      <b>Your free trial:</b> full access until <b>${esc(ends)}</b>. No card needed.<br>
      After that, keep going for <b>$7.99/month</b> or <b>$79.99/year</b>. Or don't, and nothing is charged.
    </div>
    <p style="margin:18px 0 0;font-size:14px;color:#33433a;"><b>Tip:</b> 10–15 minutes a few times a week is all it takes. On iPhone, open the link in Safari and tap Share → <i>Add to Home Screen</i> to keep it one tap away.</p>
    <p style="margin:22px 0 0;">See you on the pitch,<br>The Soccer IQ Lab team</p>
  </td></tr>
  <tr><td style="padding:16px 28px 24px;font-size:11.5px;line-height:1.6;color:#5d6f63;border-top:1px solid #e5ece3;">
    You're receiving this because you created a Soccer IQ Lab account with ${esc(email)}.<br>
    ${unsub}<br>${footerAddr}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `${greeting(name, email).replace(/&#39;/g, "'")}

Thanks for signing up for Soccer IQ Lab. We've spent the last few weeks making it a lot better, and your 14-day free trial starts today.

What's new:
- Rondos & small-sided games: 3v1, 4v2, neutrals and bumpers, or build your own.
- Smoother live games: players move and react like the real thing.
- 9 courses, 54 lessons: wingers, the #10, the #6, the #9, 3v3 basics, 7v7 and more.

Start training: ${APP}/

Your free trial: full access until ${ends}. No card needed. After that, keep going for $7.99/month or $79.99/year. Or don't, and nothing is charged.

See you on the pitch,
The Soccer IQ Lab team

You're receiving this because you created a Soccer IQ Lab account with ${email}.
${REPLY_TO ? `Unsubscribe: reply with "unsubscribe" or email ${REPLY_TO}` : "[Unsubscribe link goes here]"}
${POSTAL || "[Your mailing address goes here]"}`;
  return { subject, html, text };
}

async function send(to, data, tag) {
  const { subject, html, text } = render(data);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject: tag ? `${tag} ${subject}` : subject, html, text, ...(REPLY_TO ? { reply_to: REPLY_TO } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.message || JSON.stringify(j)}`);
  return j.id;
}

// Who gets it: players whose trial started at the billing launch (Dec 2, 2026),
// i.e. accounts created before then, not test accounts, not subscribed.
async function recipients() {
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const users = (await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: h })).json()).users;
  const profs = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?select=id,role,display_name,trial_ends_at,comped`, { headers: h })).json();
  const subs = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/subscriptions?select=user_id,status`, { headers: h })).json();
  const paying = new Set(subs.filter((s) => ["active", "trialing", "past_due"].includes(s.status)).map((s) => s.user_id));
  const byId = new Map(profs.map((p) => [p.id, p]));
  return users
    .filter((u) => u.email && !u.email.endsWith(".test") && new Date(u.created_at) < new Date("2026-12-02T00:00:00Z"))
    .map((u) => ({ id: u.id, email: u.email, p: byId.get(u.id) }))
    .filter((x) => x.p && x.p.role === "player" && !x.p.comped && !paying.has(x.id) && x.p.trial_ends_at && new Date(x.p.trial_ends_at) > new Date())
    .map((x) => ({ id: x.id, email: x.email, name: x.p.display_name, trialEnds: x.p.trial_ends_at }));
}

const args = process.argv.slice(2);
if (args[0] === "--test") {
  const to = args.slice(1);
  if (!to.length) { console.error("Give one or more test addresses."); process.exit(1); }
  for (const addr of to) console.log("test sent to", addr, "→", await send(addr, { name: "", email: addr, trialEnds: "2026-12-16T12:00:00Z" }, "[TEST]"));
} else if (args[0] === "--list") {
  const list = await recipients();
  console.log(`${list.length} recipients:`);
  for (const r of list) console.log(" ", r.email, "| trial ends", fmtDate(r.trialEnds));
} else if (args[0] === "--send-all" && args.includes("--yes")) {
  if (!POSTAL || !REPLY_TO) { console.error("Set POSTAL_ADDRESS and REPLY_TO first (US anti-spam law)."); process.exit(1); }
  const sent = fs.existsSync(SENT_LOG) ? JSON.parse(fs.readFileSync(SENT_LOG, "utf8")) : {};
  for (const r of await recipients()) {
    if (sent[r.id]) { console.log("skip (already sent)", r.email); continue; }
    try { const id = await send(r.email, r); sent[r.id] = { email: r.email, id, at: new Date().toISOString() }; console.log("sent", r.email); }
    catch (e) { console.log("FAILED", r.email, e.message); }
    fs.writeFileSync(SENT_LOG, JSON.stringify(sent, null, 2));
    await new Promise((res) => setTimeout(res, 600)); // stay under Resend's rate limit
  }
} else {
  console.log("Usage: --test <email…> | --list | --send-all --yes");
}
