// A visitor's own support conversation, unlocked by the private token they got
// when they sent it (kept in their browser), so they can see Marcus's replies
// and answer without signing in.
//   GET  ?id=&token=         → { ticket }
//   POST { id, token, text } → { ticket }   reply (re-opens it, tells Marcus)
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getTicket, addMessage, notifySupport, publicView, withImageUrls } from "@/lib/supportStore";
import { supportOpen } from "@/lib/supportHours";

export const dynamic = "force-dynamic";
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function unlock(id: string, token: string) {
  const t = await getTicket(id);
  if (!t?.token || token.length !== t.token.length) return null;
  return timingSafeEqual(Buffer.from(token), Buffer.from(t.token)) ? t : null;
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const t = await unlock(u.searchParams.get("id") ?? "", u.searchParams.get("token") ?? "");
  return t ? NextResponse.json({ ticket: await withImageUrls(publicView(t)) }) : bad("Not found", 404);
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { id?: string; token?: string; text?: string; images?: string[] };
  const text = String(b.text ?? "").trim().slice(0, 3000);
  if (text.length < 2 && !b.images?.length) return bad("Write a message first");
  const t0 = await unlock(String(b.id ?? ""), String(b.token ?? ""));
  if (!t0) return bad("Not found", 404);
  let t;
  try { t = await addMessage(t0.id, "customer", text, b.images); } catch (e) { return bad((e as Error).message); }
  await notifySupport(t, supportOpen(), false);
  return NextResponse.json({ ticket: await withImageUrls(publicView(t)) });
}
