// Send a newsletter issue to active Beehiiv subscribers of one audience (custom field "Audience"),
// skipping anyone opted out in the app (app_metadata.email_opt_out). Adds the legal footer with a
// signed one-click unsubscribe link per recipient (needs NEWSLETTER_UNSUB_SECRET, same as the app).
//   node scripts/newsletter/send-issue.mjs <file.html> "<Subject>" <member|lead> --list
//   node scripts/newsletter/send-issue.mjs <file.html> "<Subject>" <member|lead> --send --yes
//   node scripts/newsletter/send-issue.mjs <file.html> "<Subject>" test:<email> --send --yes   (one test copy)
// Sent addresses are logged in scripts/newsletter/.sent-<file>.json so nobody gets an issue twice.
import fs from "fs";
import { createHmac } from "crypto";
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n")
  .filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const [file, subject, audience, mode] = process.argv.slice(2);
const BH_KEY = process.env.BEEHIIV_API_KEY, BH_PUB = process.env.BEEHIIV_PUBLICATION_ID;
const REPLY_TO = "marcus@thesocceriqlab.com", POSTAL = "108 Stargazer Court, Holly Springs, NC 27540";
const LOG = new URL(audience.startsWith("test:") ? `./.sent-test.json` : `./.sent-${file}.json`, import.meta.url);
const body = fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
const UNSUB_SECRET = process.env.NEWSLETTER_UNSUB_SECRET || env.NEWSLETTER_UNSUB_SECRET;
if (!UNSUB_SECRET) { console.log("NEWSLETTER_UNSUB_SECRET missing: pull the Vercel env first"); process.exit(1); }
const APP = "https://app.thesocceriqlab.com";
// Per-recipient signed unsubscribe link (same token as src/lib/unsubToken.ts).
const unsubQs = (to) => `e=${encodeURIComponent(to)}&t=${createHmac("sha256", UNSUB_SECRET).update(to.trim().toLowerCase()).digest("base64url").slice(0, 32)}`;
const htmlFor = (to) => `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#E6F5EA;">${body}
<p style="max-width:600px;margin:14px auto 0;font-family:Arial,sans-serif;font-size:12.5px;color:#5d6f63;text-align:center;line-height:1.6;">
You're getting this because you signed up for Soccer IQ Lab updates.<br>
<a href="${APP}/unsubscribe?${unsubQs(to)}" style="color:#2E6FE0;text-decoration:underline;font-weight:bold;">Unsubscribe</a> &nbsp;·&nbsp;
<a href="${APP}/account" style="color:#2E6FE0;text-decoration:underline;">Newsletter settings</a><br>
Soccer IQ Lab, ${POSTAL}</p></body></html>`;

async function subscribers() {
  if (audience.startsWith("test:")) return [audience.slice(5).toLowerCase()]; // test send to one address
  const out = []; let cursor = "";
  for (let i = 0; i < 50; i++) {
    const u = `https://api.beehiiv.com/v2/publications/${BH_PUB}/subscriptions?limit=100&status=active&expand[]=custom_fields${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const j = await (await fetch(u, { headers: { Authorization: `Bearer ${BH_KEY}` } })).json();
    for (const s of j.data || []) {
      const a = (s.custom_fields || []).find((f) => f.name === "Audience")?.value;
      if (s.status === "active" && a === audience) out.push(s.email.toLowerCase());
    }
    if (!j.has_more || !j.next_cursor) break; cursor = j.next_cursor;
  }
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const users = (await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: h })).json()).users;
  const optedOut = new Set(users.filter((u) => u.app_metadata?.email_opt_out).map((u) => u.email.toLowerCase()));
  return [...new Set(out)].filter((e) => !optedOut.has(e) && !e.endsWith(".test"));
}
const list = await subscribers();
if (mode === "--list") { console.log(`${list.length} ${audience} subscribers`); list.forEach((e) => console.log(" ", e)); process.exit(0); }
if (mode !== "--send" || !process.argv.includes("--yes")) { console.log("add --send --yes to send"); process.exit(1); }
const sent = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, "utf8")) : {};
let n = 0;
for (const to of list) {
  if (sent[to]) { console.log("skip (already sent)", to); continue; }
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `Marcus at Soccer IQ Lab <${env.RESEND_FROM_EMAIL}>`, to: [to], subject, html: htmlFor(to), reply_to: REPLY_TO,
      headers: { "List-Unsubscribe": `<${APP}/api/unsubscribe?${unsubQs(to)}>, <mailto:${REPLY_TO}?subject=Unsubscribe>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }) });
  const j = await r.json();
  if (r.ok) { sent[to] = { id: j.id, at: new Date().toISOString() }; n++; console.log("sent", to); } else console.log("FAILED", to, JSON.stringify(j).slice(0, 120));
  fs.writeFileSync(LOG, JSON.stringify(sent, null, 2)); await new Promise((res) => setTimeout(res, 600));
}
console.log(`done: ${n} sent`);
