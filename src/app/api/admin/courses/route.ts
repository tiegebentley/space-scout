// Master-only course settings (used by the level picker and Hide buttons on the course page).
//   GET  → { levels: { [courseId]: level }, hiddenLessons: string[] }   (admin-set only)
//   POST → { courseId, level }        level null resets to the built-in level
//        → { lessonId, hidden }       hide / show a lesson for players and coaches
//        → { courseId, hidden }       hide / show a whole course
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

async function current(): Promise<{ levels: Record<string, string>; hiddenLessons: string[]; hiddenCourses: string[] }> {
  const { data } = await getSupabaseAdmin().from("custom_lessons").select("data").eq("id", ID).maybeSingle();
  const d = (data?.data ?? {}) as { levels?: Record<string, string>; hiddenLessons?: string[]; hiddenCourses?: string[] };
  return { levels: d.levels ?? {}, hiddenLessons: Array.isArray(d.hiddenLessons) ? d.hiddenLessons : [], hiddenCourses: Array.isArray(d.hiddenCourses) ? d.hiddenCourses : [] };
}

export async function GET() {
  if (!(await masterId())) return NextResponse.json({ error: "Master only" }, { status: 403 });
  return NextResponse.json(await current());
}

export async function POST(req: Request) {
  const uid = await masterId();
  if (!uid) return NextResponse.json({ error: "Master only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const cur = await current();
  const { courseId, level, lessonId, hidden } = body as { courseId?: string; level?: string | null; lessonId?: string; hidden?: boolean };
  if (lessonId !== undefined) {
    if (!COURSES.some((c) => c.lessonIds.includes(lessonId))) return NextResponse.json({ error: "Unknown lesson" }, { status: 400 });
    const set = new Set(cur.hiddenLessons);
    if (hidden) set.add(lessonId); else set.delete(lessonId);
    cur.hiddenLessons = [...set];
  } else if (courseId !== undefined && hidden !== undefined) {
    if (!COURSES.some((c) => c.id === courseId)) return NextResponse.json({ error: "Unknown course" }, { status: 400 });
    const set = new Set(cur.hiddenCourses);
    if (hidden) set.add(courseId); else set.delete(courseId);
    cur.hiddenCourses = [...set];
  } else {
    if (!courseId || !COURSES.some((c) => c.id === courseId)) return NextResponse.json({ error: "Unknown course" }, { status: 400 });
    if (level !== null && !LEVELS.includes(String(level))) return NextResponse.json({ error: "Level must be beginner, intermediate or advanced" }, { status: 400 });
    const builtIn = COURSES.find((c) => c.id === courseId)!.level;
    if (level === null || level === builtIn) delete cur.levels[courseId]; else cur.levels[courseId] = String(level);
  }
  const { error } = await getSupabaseAdmin().from("custom_lessons")
    .upsert({ id: ID, owner_id: uid, is_published: true, data: { kind: "course-settings", ...cur } }, { onConflict: "id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(cur);
}
