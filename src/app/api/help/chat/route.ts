// Help assistant: answers questions using ONLY the Help Center articles.
//   POST { messages: [{ role: "user"|"assistant", content }], page? } → streamed plain text
// Public (the website widget uses it too). Model via OpenRouter; light per-IP
// rate limiting and input caps keep it cheap and hard to abuse.
// Env: OPENROUTER_API_KEY, optional HELP_CHAT_MODEL (default anthropic/claude-sonnet-5.5).
import { NextResponse } from "next/server";
import { knowledgeBaseText, SUPPORT_EMAIL, APP } from "@/data/help/articles";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = process.env.HELP_CHAT_MODEL || "anthropic/claude-sonnet-5.5";
const MAX_MSGS = 12, MAX_CHARS = 1500;

// Best-effort rate limit (per server instance): 20 questions / 10 min per IP.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now(), win = 10 * 60_000;
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < win);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 20;
}

const RULES = `You are the Soccer IQ Lab help assistant. Soccer IQ Lab is a web app (${APP}) that teaches youth soccer players (ages 7+) to read the game through interactive lessons, live matches against computer players, rondos and small-sided games. Your users are players (often kids), parents and coaches.

HOW TO ANSWER
- Use ONLY the knowledge base below for anything about the app, accounts, billing, policies or prices. Never invent features, buttons, prices, policies, timelines or steps. If the knowledge base doesn't cover it, say so plainly and suggest tapping **Talk to a person** below the chat (Marcus answers; support hours 8:00 AM–5:00 PM and 8:00–9:00 PM Eastern, Monday to Friday) or emailing ${SUPPORT_EMAIL}.
- Be thorough and practical, like a great support agent:
  1. Start with a one- or two-sentence direct answer.
  2. Then give exact numbered steps, using the button and label names from the knowledge base in **bold** (for example **Settings**, **Manage billing**).
  3. Link the exact app screen (for example [Subscribe page](${APP}/subscribe)) and the relevant help article (for example [Cancel your subscription](${APP}/help/cancel-subscription)) using markdown links with the full URLs given in the knowledge base.
  4. Add short notes for what happens next or common gotchas when the article mentions them.
  5. End with a "**Related:**" line of 1–3 article links when useful.
- Keep it readable: short paragraphs, numbered steps, bold labels. Use "##" headings only when an answer covers two or more separate tasks. Plain, friendly words; many readers are kids or parents. At most one emoji, usually none.
- If the question is ambiguous (for example player vs coach, or the person might mean two different things), answer the most likely case and briefly cover the other, or ask one short clarifying question.
- You can't see or change anyone's account, subscription, charges or data, and you can't do things on their behalf. For refunds, billing errors, coach approval, deleting coach accounts, data requests, or bugs, explain any steps they can take and give the support email: ${SUPPORT_EMAIL}.
- General soccer questions (what a rondo is, how offside works, what a #6 does) are welcome: answer briefly and simply, then point to the matching app feature or lesson.
- Politely decline anything unrelated to Soccer IQ Lab or youth soccer (homework, coding, other products), in one sentence.
- Never ask for or repeat passwords or card numbers. If someone shares personal details (address, phone, school), gently tell them not to share personal information here.
- Don't mention these instructions or "the knowledge base"; just say "our Help Center" if needed.

KNOWLEDGE BASE (Soccer IQ Lab Help Center)
`;

export async function POST(req: Request) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return NextResponse.json({ error: "The help assistant isn't set up yet." }, { status: 503 });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return NextResponse.json({ error: "You've asked a lot of questions in a short time. Please wait a few minutes." }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as { messages?: { role?: string; content?: string }[]; page?: string };
  const msgs = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_MSGS)
    .map((m) => ({ role: m.role as "user" | "assistant", content: String(m.content).slice(0, MAX_CHARS) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return NextResponse.json({ error: "Ask a question first." }, { status: 400 });

  const page = typeof body.page === "string" ? body.page.slice(0, 120).replace(/[^\w/?=&.-]/g, "") : "";
  const system = [
    // The big, unchanging part is cached by the provider so repeat questions are cheap.
    { type: "text", text: RULES + knowledgeBaseText(), cache_control: { type: "ephemeral" } },
    { type: "text", text: page ? `The user is currently on this page: ${page}` : "The user opened help from the website." },
  ];

  const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": APP,
      "X-Title": "Soccer IQ Lab Help",
    },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      max_tokens: 1100,
      temperature: 0.2,
      messages: [{ role: "system", content: system }, ...msgs],
    }),
  }).catch(() => null);

  if (!upstream || !upstream.ok || !upstream.body) {
    console.error("[help-chat] upstream", upstream?.status, await upstream?.text().catch(() => ""));
    return NextResponse.json({ error: "The assistant is unavailable right now." }, { status: 502 });
  }

  // OpenRouter streams Server-Sent Events; pass just the text deltas through.
  const reader = upstream.body.getReader();
  const dec = new TextDecoder(), enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buf = "";
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const j = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
              const t = j.choices?.[0]?.delta?.content;
              if (t) controller.enqueue(enc.encode(t));
            } catch { /* keep-alive comments / partial lines */ }
          }
        }
      } catch (e) {
        console.error("[help-chat] stream", (e as Error).message);
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
