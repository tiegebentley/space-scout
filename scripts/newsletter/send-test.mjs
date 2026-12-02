// Send a newsletter issue to yourself as a test (Resend).
//   node scripts/newsletter/send-test.mjs issue-001.html "Subject" you@example.com
import fs from "fs";
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n")
  .filter((l) => l.includes("=") && !l.startsWith("#"))
  .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const [file, subject, ...to] = process.argv.slice(2);
const body = fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
const html = `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#E6F5EA;">${body}
<p style="max-width:600px;margin:14px auto 0;font-family:Arial,sans-serif;font-size:11.5px;color:#5d6f63;text-align:center;">TEST COPY. Beehiiv adds the real unsubscribe link and mailing address when the issue is sent.</p></body></html>`;
for (const addr of to) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `Marcus at Soccer IQ Lab <${env.RESEND_FROM_EMAIL}>`, to: [addr], subject: `[TEST] ${subject}`, html }),
  });
  console.log(addr, r.status, (await r.json()).id);
}
