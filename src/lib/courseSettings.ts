"use client";
// Course settings an admin can change in the app:
//   levels         each course's level tag (beginner / intermediate / advanced)
//   hiddenLessons  lessons players and coaches don't see (the master still does)
//   hiddenCourses  whole courses players and coaches don't see
// Stored as ONE published row in custom_lessons (id "settings:courses") so every
// signed-in user can read it; only the master-only /api/admin/courses route
// writes it. fetchLessons() skips "settings:" rows so it never shows as a lesson.
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { Course } from "@/types/lessons";

export const COURSE_SETTINGS_ID = "settings:courses";
export type CourseLevel = Course["level"];
export const COURSE_LEVELS: CourseLevel[] = ["beginner", "intermediate", "advanced"];
export interface CourseSettings { levels: Record<string, CourseLevel>; hiddenLessons: string[]; hiddenCourses: string[] }
const EMPTY: CourseSettings = { levels: {}, hiddenLessons: [], hiddenCourses: [] };

let cache: CourseSettings | null = null;
let inflight: Promise<CourseSettings> | null = null;
const listeners = new Set<(s: CourseSettings) => void>();

export function normalizeSettings(raw: unknown): CourseSettings {
  const d = (raw ?? {}) as Partial<CourseSettings>;
  const levels = Object.fromEntries(Object.entries(d.levels ?? {}).filter(([, v]) => COURSE_LEVELS.includes(v as CourseLevel))) as Record<string, CourseLevel>;
  const strs = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
  return { levels, hiddenLessons: strs(d.hiddenLessons), hiddenCourses: strs(d.hiddenCourses) };
}

async function load(): Promise<CourseSettings> {
  try {
    const { data } = await getSupabaseBrowser().from("custom_lessons").select("data").eq("id", COURSE_SETTINGS_ID).maybeSingle();
    return normalizeSettings(data?.data);
  } catch { return EMPTY; }
}

export function setCourseSettingsCache(s: CourseSettings) { cache = s; listeners.forEach((f) => f(s)); }

/** Admin course settings (empty until loaded; built-in values apply meanwhile). */
export function useCourseSettings(): CourseSettings {
  const [s, setS] = useState<CourseSettings>(cache ?? EMPTY);
  useEffect(() => {
    listeners.add(setS);
    if (!cache) { inflight ??= load(); inflight.then((v) => { inflight = null; setCourseSettingsCache(v); }); }
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

export const useCourseLevels = () => useCourseSettings().levels;
export const levelOf = (course: Course, levels: Record<string, CourseLevel>): CourseLevel => levels[course.id] ?? course.level;
/** Lesson ids a user should see in a course: hidden ones are dropped unless you're the master. */
export const visibleLessonIds = (course: Course, s: CourseSettings, isMaster: boolean) =>
  isMaster ? course.lessonIds : s.hiddenCourses.includes(course.id) ? [] : course.lessonIds.filter((id) => !s.hiddenLessons.includes(id));
/** Courses a user should see: hidden ones are dropped unless you're the master. */
export const visibleCourses = <T extends Course>(courses: T[], s: CourseSettings, isMaster: boolean) =>
  isMaster ? courses : courses.filter((c) => !s.hiddenCourses.includes(c.id));
