// A signed-in customer's own support conversations.
//   GET  → { tickets }
//   POST → { id, text }   reply on one of your conversations (re-opens it, tells Marcus)
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { listTickets, getTicket, addMessage, notifySupport, withImageUrls } from "@/lib/supportStore";
import { supportOpen } from "@/lib/supportHours";

export const dynamic = "force-dynamic";
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function me() {
  const { data: { user } } = await (await getSupabaseServer()).auth.getUser();
  return user;
}

export async function GET() {
  const user = await me();
  if (!user) return bad("Not signed in", 401);
  const tickets = await Promise.all((await listTickets((t) => t.userId === user.id)).map((t) => withImageUrls(t)));
  return NextResponse.json({ tickets });
}

export async function POST(req: Request) {
  const user = await me();
  if (!user) return bad("Not signed in", 401);
  const b = (await req.json().catch(() => ({}))) as { id?: string; text?: string; images?: string[] };
  const text = String(b.text ?? "").trim().slice(0, 3000);
  if (text.length < 2 && !b.images?.length) return bad("Write a message first");
  const t0 = await getTicket(String(b.id ?? ""));
  if (!t0 || t0.userId !== user.id) return bad("Not found", 404);
  let t;
  try { t = await addMessage(t0.id, "customer", text, b.images); } catch (e) { return bad((e as Error).message); }
  await notifySupport(t, supportOpen(), false);
  return NextResponse.json({ ticket: await withImageUrls(t) });
}
