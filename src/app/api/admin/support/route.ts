// Master-only support inbox.
//   GET  → { tickets }                                     newest activity first
//   POST → { id, action: "reply", text }                   answer (emails the customer, marks answered)
//        → { id, action: "status", status }                open | answered | closed
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { listTickets, addMessage, setStatus, emailCustomer, withImageUrls, type TicketStatus } from "@/lib/supportStore";

export const dynamic = "force-dynamic";

async function isMaster() {
  const supabase = await getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "master";
}
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function GET() {
  if (!(await isMaster())) return bad("Master only", 403);
  return NextResponse.json({ tickets: await Promise.all((await listTickets()).map((t) => withImageUrls(t))) });
}

export async function POST(req: Request) {
  if (!(await isMaster())) return bad("Master only", 403);
  const b = (await req.json().catch(() => ({}))) as { id?: string; action?: string; text?: string; status?: string; images?: string[] };
  try {
    if (b.action === "reply") {
      const text = String(b.text ?? "").trim().slice(0, 5000);
      if (!text && !b.images?.length) return bad("Write a reply first");
      const t = await addMessage(String(b.id), "support", text, b.images);
      const emailed = await emailCustomer(t, "reply");
      return NextResponse.json({ ticket: await withImageUrls(t), emailed });
    }
    if (b.action === "status" && ["open", "answered", "closed"].includes(String(b.status))) {
      return NextResponse.json({ ticket: await withImageUrls(await setStatus(String(b.id), b.status as TicketStatus)) });
    }
    return bad("Unknown action");
  } catch (e) {
    return bad((e as Error).message);
  }
}
