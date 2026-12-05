// Master-only feedback inbox.
//   GET  → { entries }                 every lesson rating, feedback form and review, newest first
//   POST → { path, published }         publish / unpublish a review on the website
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { listEntries, setPublished } from "@/lib/feedbackStore";

export const dynamic = "force-dynamic";

async function isMaster() {
  const supabase = await getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "master";
}

export async function GET() {
  if (!(await isMaster())) return NextResponse.json({ error: "Master only" }, { status: 403 });
  return NextResponse.json({ entries: await listEntries() });
}

export async function POST(req: Request) {
  if (!(await isMaster())) return NextResponse.json({ error: "Master only" }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { path?: string; published?: boolean };
  try {
    return NextResponse.json({ entry: await setPublished(String(b.path ?? ""), !!b.published) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
