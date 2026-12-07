// "Why we went quiet + we launch on <date>, your trial starts then" email, from
// Marcus, for accounts created before billing launched.
//
//   LAUNCH_DATE=2027-01-05 node scripts/trial-email.mjs --test you@example.com   send test copies
//   LAUNCH_DATE=… node scripts/trial-email.mjs --list                            show who would get it
//   LAUNCH_DATE=… node scripts/trial-email.mjs --set-trials --yes                set their trial to end launch + 14 days
//   LAUNCH_DATE=… node scripts/trial-email.mjs --send-all --yes                  send to everyone on the list
//
// Sends through Resend from RESEND_FROM_EMAIL. --send-all records who was emailed
// in scripts/.trial-email-sent.json so nobody gets it twice.
import fs from "fs";

const env = Object.fromEntries(fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")
  .filter((l) => l.includes("=") && !l.startsWith("#"))
  .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const APP = "https://app.thesocceriqlab.com";
const FROM = `Marcus at Soccer IQ Lab <${env.RESEND_FROM_EMAIL}>`;
const REPLY_TO = process.env.REPLY_TO || "";          // set before the real send
const POSTAL = process.env.POSTAL_ADDRESS || "";      // required by US law (CAN-SPAM) for the real send
const LAUNCH = process.env.LAUNCH_DATE ? new Date(`${process.env.LAUNCH_DATE}T12:00:00-05:00`) : null;
const TRIAL_END = LAUNCH ? new Date(LAUNCH.getTime() + 14 * 864e5) : null;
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

const hl = (t) => `<span style="background:#fff3cd;color:#8a5a00;padding:1px 4px;border-radius:3px;">${t}</span>`;

function render({ name, email }) {
  const launch = LAUNCH ? fmtDate(LAUNCH) : null;
  const ends = TRIAL_END ? fmtDate(TRIAL_END) : null;
  const launchH = launch ? esc(launch) : hl("[LAUNCH DATE]");
  const endsH = ends ? esc(ends) : hl("[TRIAL END DATE]");
  // On or after launch day the copy says "we're live / starts today".
  const live = !!LAUNCH && Date.now() >= LAUNCH.getTime() - 12 * 3600e3; // from midnight ET on launch day
  const subject = live ? "Soccer IQ Lab is live, and your free trial starts today"
    : `Soccer IQ Lab launches ${launch || "[LAUNCH DATE]"}, and your free trial starts then`;
  const preheader = live ? "Why we went quiet, what we built, and your free trial starts today." : "Why we went quiet, what we built, and the date your free trial starts.";
  const footerAddr = POSTAL ? esc(POSTAL) : `<span style="background:#fff3cd;color:#8a5a00;padding:1px 4px;border-radius:3px;">[Your mailing address goes here — required before sending to customers]</span>`;
  const unsub = REPLY_TO
    ? `Don't want these emails? <a href="mailto:${esc(REPLY_TO)}?subject=Unsubscribe" style="color:#5d6f63;">Unsubscribe</a>.`
    : `<span style="background:#fff3cd;color:#8a5a00;padding:1px 4px;border-radius:3px;">[Unsubscribe link goes here]</span>`;
  const li = (icon, bold, rest) => `<tr><td style="padding:4px 10px 4px 0;vertical-align:top;">${icon}</td><td style="padding:4px 0;"><b>${bold}</b> ${rest}</td></tr>`;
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
    <p style="margin:0 0 14px;">You signed up for Soccer IQ Lab a little while ago, so thank you. You may also have noticed we went quiet after that, and I want to be upfront about why.</p>
    <p style="margin:0 0 14px;">Over the past few weeks we've been heads-down on two things: the business side of getting Soccer IQ Lab ready to launch properly, and the product itself. That meant fixing bugs, tightening up how everything runs, and rebuilding the parts that weren't good enough yet. We'd rather earn your time than fill your inbox, so we waited until it was ready.</p>
    <p style="margin:0 0 8px;"><b>${live ? `We launched today, ${launchH}.` : `We officially launch on ${launchH}.`}</b> Here's what's changed:</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5;">
      ${li("🎮", "Smarter live games:", "players move, press and support like real teammates.")}
      ${li("🔺", "Rondos &amp; small-sided games:", "3v1, 4v2, neutrals and bumpers, or build your own.")}
      ${li("📚", "9 courses, 54 lessons:", "every position, from 3v3 basics to 7v7.")}
      ${li("🔧", "Lots of fixes:", "smoother touch controls, reliable progress tracking, password reset, and a proper account page.")}
    </table>
    <div style="background:#F3F7F2;border-radius:12px;padding:14px 16px;font-size:14.5px;line-height:1.55;margin:20px 0 0;">
      ${live ? `<b>Your 14-day free trial starts today</b> and runs through <b>${endsH}</b>. No card needed.` : `<b>Your 14-day free trial starts on launch day</b>, ${launchH}, and runs through <b>${endsH}</b>. No card needed. Because you signed up early, the app is open to you right now too, if you'd like a head start.`}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0;"><tr><td style="background:#2E6FE0;border-radius:12px;">
      <a href="${APP}/" style="display:inline-block;padding:14px 28px;color:#ffffff;font-weight:bold;font-size:16px;text-decoration:none;">Take an early look →</a>
    </td></tr></table>
    <p style="margin:0 0 14px;font-size:14px;color:#33433a;">After the trial it's $7.99/month or $79.99/year, or nothing at all if it's not for you.</p>
    <p style="margin:0 0 14px;">If anything feels off, or you have an idea, just reply to this email. It comes straight to me, and I read every one.</p>
    <p style="margin:18px 0 0;">Thanks for your patience,<br><b>Marcus</b><br><span style="color:#5d6f63;font-size:14px;">Founder, Soccer IQ Lab</span></p>
    <p style="margin:20px 0 0;font-size:13.5px;color:#33433a;"><b>P.S.</b> As a member you'll also get our short Soccer IQ Lab newsletter: game-reading tips, new lessons and app updates. Not for you? One click on the unsubscribe link in any issue and it stops.</p>
  </td></tr>
  <tr><td style="padding:16px 28px 24px;font-size:11.5px;line-height:1.6;color:#5d6f63;border-top:1px solid #e5ece3;">
    You're receiving this because you created a Soccer IQ Lab account with ${esc(email)}.<br>
    ${unsub}<br>${footerAddr}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `${greeting(name, email).replace(/&#39;/g, "'")}

You signed up for Soccer IQ Lab a little while ago, so thank you. You may also have noticed we went quiet after that, and I want to be upfront about why.

Over the past few weeks we've been heads-down on two things: the business side of getting Soccer IQ Lab ready to launch properly, and the product itself. That meant fixing bugs, tightening up how everything runs, and rebuilding the parts that weren't good enough yet. We'd rather earn your time than fill your inbox, so we waited until it was ready.

${live ? `We launched today, ${launch}.` : `We officially launch on ${launch || "[LAUNCH DATE]"}.`} Here's what's changed:
- Smarter live games: players move, press and support like real teammates.
- Rondos & small-sided games: 3v1, 4v2, neutrals and bumpers, or build your own.
- 9 courses, 54 lessons: every position, from 3v3 basics to 7v7.
- Lots of fixes: smoother touch controls, reliable progress tracking, password reset, and a proper account page.

${live ? `Your 14-day free trial starts today and runs through ${ends}. No card needed.` : `Your 14-day free trial starts on launch day, ${launch || "[LAUNCH DATE]"}, and runs through ${ends || "[TRIAL END DATE]"}. No card needed. Because you signed up early, the app is open to you right now too, if you'd like a head start.`}

Take an early look: ${APP}/

After the trial it's $7.99/month or $79.99/year, or nothing at all if it's not for you.

If anything feels off, or you have an idea, just reply to this email. It comes straight to me, and I read every one.

Thanks for your patience,
Marcus
Founder, Soccer IQ Lab

P.S. As a member you'll also get our short Soccer IQ Lab newsletter: game-reading tips, new lessons and app updates. Not for you? One click on the unsubscribe link in any issue and it stops.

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
async function recipients(createdBefore = new Date()) {
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const users = (await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: h })).json()).users;
  const profs = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?select=id,role,display_name,trial_ends_at,comped`, { headers: h })).json();
  const subs = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/subscriptions?select=user_id,status`, { headers: h })).json();
  const paying = new Set(subs.filter((s) => ["active", "trialing", "past_due"].includes(s.status)).map((s) => s.user_id));
  const byId = new Map(profs.map((p) => [p.id, p]));
  return users
    .filter((u) => u.email && !u.email.endsWith(".test") && !u.app_metadata?.email_opt_out && new Date(u.created_at) < createdBefore)
    .map((u) => ({ id: u.id, email: u.email, p: byId.get(u.id) }))
    .filter((x) => x.p && x.p.role === "player" && !x.p.comped && !paying.has(x.id))
    .map((x) => ({ id: x.id, email: x.email, name: x.p.display_name, trialEnds: x.p.trial_ends_at }));
}

const args = process.argv.slice(2);
if (args[0] === "--test") {
  const to = args.slice(1);
  if (!to.length) { console.error("Give one or more test addresses."); process.exit(1); }
  for (const addr of to) console.log("test sent to", addr, "→", await send(addr, { name: "", email: addr }, "[TEST]"));
} else if (args[0] === "--list") {
  const list = await recipients();
  console.log(`${list.length} recipients:`);
  for (const r of list) console.log(" ", r.email, "| trial ends", fmtDate(r.trialEnds));
} else if (args[0] === "--set-trials" && args.includes("--yes")) {
  // Every non-paying player who signed up before launch gets access through
  // launch + 14 days. Only ever extends a trial. Safe to re-run (e.g. on launch day).
  if (!TRIAL_END) { console.error("Set LAUNCH_DATE (YYYY-MM-DD) first."); process.exit(1); }
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" };
  for (const r of await recipients(LAUNCH)) {
    if (r.trialEnds && new Date(r.trialEnds) >= TRIAL_END) continue;
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?id=eq.${r.id}`, { method: "PATCH", headers: h, body: JSON.stringify({ trial_ends_at: TRIAL_END.toISOString() }) });
    console.log(res.ok ? "trial →" : "FAILED", fmtDate(TRIAL_END), r.email, res.ok ? "" : await res.text());
  }
} else if (args[0] === "--send-all" && args.includes("--yes")) {
  if (!LAUNCH) { console.error("Set LAUNCH_DATE (YYYY-MM-DD) first."); process.exit(1); }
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
  console.log("Usage: --test <email…> | --list | --set-trials --yes | --send-all --yes");
}
