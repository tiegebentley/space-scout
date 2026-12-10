// Master-only course settings (today: each course's level).
//   GET  → { levels: { [courseId]: "beginner" | "intermediate" | "advanced" } }  (admin-set only)
//   POST → { courseId, level }   level null resets to the built-in level
// Stored as the published custom_lessons row "settings:courses" so every signed-in
// user can read it (see src/lib/courseSettings.ts); only this route writes it.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { COURSES } from "@/data/lessons";

const ID = "settings:courses";
const LEVELS = ["beginner", "intermediate", "advanced"];

async function masterId(): Promise<string | null> {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  return p?.role === "master" ? user.id : null;
}

async function current(): Promise<Record<string, string>> {
  const { data } = await getSupabaseAdmin().from("custom_lessons").select("data").eq("id", ID).maybeSingle();
  return ((data?.data as { levels?: Record<string, string> } | null)?.levels) ?? {};
}

export async function GET() {
  if (!(await masterId())) return NextResponse.json({ error: "Master only" }, { status: 403 });
  return NextResponse.json({ levels: await current() });
}

export async function POST(req: Request) {
  const uid = await masterId();
  if (!uid) return NextResponse.json({ error: "Master only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { courseId, level } = body as { courseId?: string; level?: string | null };
  if (!courseId || !COURSES.some((c) => c.id === courseId)) return NextResponse.json({ error: "Unknown course" }, { status: 400 });
  if (level !== null && !LEVELS.includes(String(level))) return NextResponse.json({ error: "Level must be beginner, intermediate or advanced" }, { status: 400 });
  const levels = await current();
  const builtIn = COURSES.find((c) => c.id === courseId)!.level;
  if (level === null || level === builtIn) delete levels[courseId]; else levels[courseId] = String(level);
  const { error } = await getSupabaseAdmin().from("custom_lessons")
    .upsert({ id: ID, owner_id: uid, is_published: true, data: { kind: "course-settings", levels } }, { onConflict: "id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ levels });
}
