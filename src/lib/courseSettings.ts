"use client";
// Course settings an admin can change in the app (today: each course's level).
// Stored as ONE published row in custom_lessons (id "settings:courses") so every
// signed-in user can read it; only the master-only /api/admin/courses route
// writes it. fetchLessons() skips "settings:" rows so it never shows as a lesson.
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { Course } from "@/types/lessons";

export const COURSE_SETTINGS_ID = "settings:courses";
export type CourseLevel = Course["level"];
export const COURSE_LEVELS: CourseLevel[] = ["beginner", "intermediate", "advanced"];
type Levels = Record<string, CourseLevel>;

let cache: Levels | null = null;
let inflight: Promise<Levels> | null = null;
const listeners = new Set<(l: Levels) => void>();

async function load(): Promise<Levels> {
  try {
    const { data } = await getSupabaseBrowser().from("custom_lessons").select("data").eq("id", COURSE_SETTINGS_ID).maybeSingle();
    const levels = ((data?.data as { levels?: Levels } | null)?.levels) ?? {};
    return Object.fromEntries(Object.entries(levels).filter(([, v]) => COURSE_LEVELS.includes(v)));
  } catch { return {}; }
}

export function setCourseLevelsCache(l: Levels) { cache = l; listeners.forEach((f) => f(l)); }

/** Admin-set levels by course id (empty until loaded; falls back to the built-in level). */
export function useCourseLevels(): Levels {
  const [levels, setLevels] = useState<Levels>(cache ?? {});
  useEffect(() => {
    listeners.add(setLevels);
    if (!cache) { inflight ??= load(); inflight.then((l) => { inflight = null; setCourseLevelsCache(l); }); }
    return () => { listeners.delete(setLevels); };
  }, []);
  return levels;
}

export const levelOf = (course: Course, levels: Levels): CourseLevel => levels[course.id] ?? course.level;
