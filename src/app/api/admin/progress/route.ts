// Master-only: every account's lesson progress for the admin Progress page.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor } from "@/lib/billing";
import type { PlayerProgress } from "@/types/game";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "master") return NextResponse.json({ error: "Master only" }, { status: 403 });

  const admin = getSupabaseAdmin();
  const [{ data: profiles }, { data: authList }, { data: prog }] = await Promise.all([
    admin.from("profiles").select("id, role, display_name"),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("progress").select("user_id, data, updated_at"),
  ]);
  const authById = new Map((authList?.users ?? []).map((u) => [u.id, u]));
  const progById = new Map((prog ?? []).map((r) => [r.user_id as string, r as { data: PlayerProgress; updated_at: string }]));
  const users = await Promise.all((profiles ?? []).map(async (p) => {
    const a = authById.get(p.id);
    const pr = progById.get(p.id);
    const d = pr?.data;
    const lessons = (d?.completedLessons ?? []).map((id) => ({
      id, score: d?.lessonScores?.[id] ?? null, first: d?.lessonDates?.[id]?.first ?? null, last: d?.lessonDates?.[id]?.last ?? null,
    }));
    const lastCompletion = lessons.reduce<string | null>((m, l) => (l.last && (!m || l.last > m) ? l.last : m), null);
    const access = await accessFor(p.id);
    return {
      id: p.id, name: p.display_name ?? null, email: a?.email ?? null, role: p.role,
      joined: a?.created_at ?? null, lastSignIn: a?.last_sign_in_at ?? null,
      status: access.status, trialEnds: access.trial_ends_at ?? null,
      lessons, lastCompletion, lastActive: pr?.updated_at ?? null,
      level: d?.level ?? 0, matches: d?.matchesPlayed ?? 0, drills: d?.drillsCompleted?.length ?? 0,
    };
  }));
  return NextResponse.json({ users: users.filter((u) => !(u.email ?? "").endsWith(".test")) });
}
