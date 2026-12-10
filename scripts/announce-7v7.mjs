// "New lesson: Welcome to 7v7" announcement to everyone with an app account (players and coaches),
// minus test accounts and anyone who opted out (app_metadata.email_opt_out).
//   node scripts/announce-7v7.mjs --test you@example.com      send test copies
//   node scripts/announce-7v7.mjs --list                      who would get it
//   REPLY_TO=… POSTAL_ADDRESS=… node scripts/announce-7v7.mjs --send-all --yes
// --send-all records who was emailed in scripts/.announce-7v7-sent.json so nobody gets it twice.
import fs from "fs";
const env = Object.fromEntries(fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")
  .filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const FROM = `Marcus at Soccer IQ Lab <${env.RESEND_FROM_EMAIL}>`;
const REPLY_TO = process.env.REPLY_TO || "marcus@thesocceriqlab.com";
const POSTAL = process.env.POSTAL_ADDRESS || "108 Stargazer Court, Holly Springs, NC 27540";
const SENT_LOG = new URL("./.announce-7v7-sent.json", import.meta.url);
const LESSON = "https://app.thesocceriqlab.com/learn/7v7-welcome";
const VIDEO = "https://iwvymogdhvwnzqygtjim.supabase.co/storage/v1/object/public/lesson-videos/marketing/soccer-iq-lab-7v7-promo-v2.mp4";
const THUMB = "https://iwvymogdhvwnzqygtjim.supabase.co/storage/v1/object/public/lesson-videos/marketing/7v7-lesson-preview.jpg";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function greeting(name, email) {
  const n = (name || "").trim(); const local = (email || "").split("@")[0];
  if (!n || n.toLowerCase() === local.toLowerCase() || /\d{2,}|[._]/.test(n)) return "Hi there,";
  return `Hi ${esc(n.split(/\s+/)[0])},`;
}
const SUBJECT = "New lesson added: Welcome to 7v7";
const PRE = "Just added: a new lesson on the 7v7 game, the 2-3-1 and what every position does.";
function render({ name, email }) {
  const li = (t) => `<tr><td style="padding:4px 10px 4px 0;vertical-align:top;color:#1F6E3D;font-weight:bold;">✓</td><td style="padding:4px 0;">${t}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${SUBJECT}</title></head>
<body style="margin:0;padding:0;background:#E6F5EA;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(PRE)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E6F5EA;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#16241c;">
  <tr><td style="background:#1F6E3D;padding:22px 28px;color:#ffffff;">
    <div style="font-size:22px;font-weight:bold;">⚽ Soccer IQ Lab</div>
    <div style="font-size:13px;opacity:.85;margin-top:2px;">New lesson added</div></td></tr>
  <tr><td style="padding:26px 28px 8px;font-size:16px;line-height:1.55;">
    <p style="margin:0 0 14px;">${greeting(name, email)}</p>
    <p style="margin:0 0 14px;">We just added a new lesson to Soccer IQ Lab: <b>Welcome to 7v7</b>.</p>
    <p style="margin:0 0 14px;">It's the first lesson in our new 7v7 Intro course, made for players moving up to the bigger field. It covers the 2-3-1 team shape and what every position does, including the new jobs at the back.</p>
    <p style="margin:0 0 16px;text-align:center;"><a href="${VIDEO}"><img src="${THUMB}" width="280" alt="Welcome to 7v7: the 2-3-1 with all seven positions" style="width:280px;max-width:100%;border-radius:14px;border:0;"></a><br>
    <a href="${VIDEO}" style="font-size:13px;color:#2E6FE0;">▶ Watch the 60-second preview</a></p>
<p style="margin:0 0 6px;"><b>What's in the lesson:</b></p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:15px;">
      ${li("A short narrated video on the 2-3-1: two defenders, three midfielders and one forward")}
      ${li("Tap-to-learn cards for every position, from the #1 to the #10")}
      ${li("Quick questions to check it clicked")}
      ${li("A live 7v7 game to finish, playing as the #6")}
    </table>
    <p style="margin:0 0 20px;">More 7v7 lessons are on the way.</p>
    <p style="margin:0 0 24px;text-align:center;"><a href="${LESSON}" style="display:inline-block;background:#2B8A4E;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:12px;">Try the 7v7 lesson</a></p>
    <p style="margin:0 0 6px;">See you on the field,</p><p style="margin:0 0 22px;"><b>Marcus</b><br><span style="color:#5d6f63;font-size:14px;">Soccer IQ Lab</span></p>
  </td></tr>
  <tr><td style="padding:16px 28px 22px;border-top:1px solid #e5ece3;font-size:12px;color:#5d6f63;line-height:1.5;">
    You're getting this because you have a Soccer IQ Lab account.<br>${esc(POSTAL)}<br>
    Don't want these emails? <a href="mailto:${esc(REPLY_TO)}?subject=Unsubscribe" style="color:#5d6f63;">Unsubscribe</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${greeting(name, email).replace(/&#39;/g, "'")}

We just added a new lesson to Soccer IQ Lab: Welcome to 7v7.

It's the first lesson in our new 7v7 Intro course, made for players moving up to the bigger field. It covers the 2-3-1 team shape and what every position does, including the new jobs at the back.

What's in the lesson:

- A short narrated video on the 2-3-1: two defenders, three midfielders and one forward
- Tap-to-learn cards for every position, from the #1 to the #10
- Quick questions to check it clicked
- A live 7v7 game to finish, playing as the #6

More 7v7 lessons are on the way.

Try the 7v7 lesson: ${LESSON}
Watch the 60-second preview: ${VIDEO}

See you on the field,
Marcus
Soccer IQ Lab

You're getting this because you have a Soccer IQ Lab account. ${POSTAL}
Unsubscribe: reply with "Unsubscribe" or email ${REPLY_TO}`;
  return { html, text };
}
async function send(to, data, tag = "") {
  const { html, text } = render(data);
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject: tag ? `${tag} ${SUBJECT}` : SUBJECT, html, text, reply_to: REPLY_TO,
      headers: { "List-Unsubscribe": `<mailto:${REPLY_TO}?subject=Unsubscribe>` } }) });
  const j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j)); return j.id;
}
async function recipients() {
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const users = (await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: h })).json()).users;
  const profs = await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?select=id,role,display_name`, { headers: h })).json();
  const byId = new Map(profs.map((p) => [p.id, p]));
  return users.filter((u) => u.email && !u.email.endsWith(".test") && !u.app_metadata?.email_opt_out)
    .map((u) => ({ id: u.id, email: u.email, p: byId.get(u.id) }))
    .filter((x) => x.p && ["player", "coach"].includes(x.p.role))
    .map((x) => ({ id: x.id, email: x.email, name: x.p.display_name, role: x.p.role }));
}
const args = process.argv.slice(2);
if (args[0] === "--test") { for (const a of args.slice(1)) console.log("test sent to", a, "→", await send(a, { name: "", email: a }, "[TEST]")); }
else if (args[0] === "--list") { const l = await recipients(); console.log(`${l.length} recipients (${l.filter((x) => x.role === "coach").length} coaches)`); for (const r of l) console.log(" ", r.role, r.email); }
else if (args[0] === "--send-all" && args.includes("--yes")) {
  const sent = fs.existsSync(SENT_LOG) ? JSON.parse(fs.readFileSync(SENT_LOG, "utf8")) : {};
  for (const r of await recipients()) {
    if (sent[r.id]) { console.log("skip (already sent)", r.email); continue; }
    try { const id = await send(r.email, r); sent[r.id] = { email: r.email, id, at: new Date().toISOString() }; console.log("sent", r.email); }
    catch (e) { console.log("FAILED", r.email, e.message); }
    fs.writeFileSync(SENT_LOG, JSON.stringify(sent, null, 2)); await new Promise((res) => setTimeout(res, 600));
  }
} else console.log("Usage: --test <email…> | --list | --send-all --yes");
