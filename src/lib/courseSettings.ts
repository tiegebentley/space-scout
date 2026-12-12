"use client";
// Course settings an admin can change in the app:
//   levels         each course's level tag (beginner / intermediate / advanced)
//   hiddenLessons  lessons players and coaches don't see (the master still does)
//   courseStatus   live / coming-soon / hidden per course (overrides the built-in
//                  comingSoon flag; hiddenCourses is the older form of "hidden")
// Stored as ONE published row in custom_lessons (id "settings:courses") so every
// signed-in user can read it; only the master-only /api/admin/courses route
// writes it. fetchLessons() skips "settings:" rows so it never shows as a lesson.
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { Course } from "@/types/lessons";

export const COURSE_SETTINGS_ID = "settings:courses";
export type CourseLevel = Course["level"];
export const COURSE_LEVELS: CourseLevel[] = ["beginner", "intermediate", "advanced"];
export type CourseStatus = "live" | "coming-soon" | "hidden";
export const COURSE_STATUSES: { id: CourseStatus; label: string }[] = [
  { id: "live", label: "Live" }, { id: "coming-soon", label: "Coming soon" }, { id: "hidden", label: "Hidden" },
];
// approvedLessons: lessons the master has reviewed and approved for release.
// releaseDates: planned release day (YYYY-MM-DD) per lesson, shown to the master.
export interface CourseSettings { levels: Record<string, CourseLevel>; hiddenLessons: string[]; hiddenCourses: string[]; courseStatus: Record<string, CourseStatus>; approvedLessons: string[]; releaseDates: Record<string, string> }
const EMPTY: CourseSettings = { levels: {}, hiddenLessons: [], hiddenCourses: [], courseStatus: {}, approvedLessons: [], releaseDates: {} };

let cache: CourseSettings | null = null;
let inflight: Promise<CourseSettings> | null = null;
const listeners = new Set<(s: CourseSettings) => void>();

export function normalizeSettings(raw: unknown): CourseSettings {
  const d = (raw ?? {}) as Partial<CourseSettings>;
  const levels = Object.fromEntries(Object.entries(d.levels ?? {}).filter(([, v]) => COURSE_LEVELS.includes(v as CourseLevel))) as Record<string, CourseLevel>;
  const strs = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
  const ok = COURSE_STATUSES.map((x) => x.id) as string[];
  const courseStatus = Object.fromEntries(Object.entries(d.courseStatus ?? {}).filter(([, v]) => ok.includes(v as string))) as Record<string, CourseStatus>;
  const releaseDates = Object.fromEntries(Object.entries(d.releaseDates ?? {}).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  return { levels, hiddenLessons: strs(d.hiddenLessons), hiddenCourses: strs(d.hiddenCourses), courseStatus, approvedLessons: strs(d.approvedLessons), releaseDates };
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
/** A course's status: the admin's choice, else the built-in comingSoon flag. */
export const statusOf = (course: Course, s: CourseSettings): CourseStatus =>
  s.courseStatus[course.id] ?? (s.hiddenCourses.includes(course.id) ? "hidden" : course.comingSoon ? "coming-soon" : "live");
export const visibleLessonIds = (course: Course, s: CourseSettings, isMaster: boolean) =>
  isMaster ? course.lessonIds : statusOf(course, s) === "hidden" ? [] : course.lessonIds.filter((id) => !s.hiddenLessons.includes(id));
/** Courses a user should see: hidden ones are dropped unless you're the master. */
export const visibleCourses = <T extends Course>(courses: T[], s: CourseSettings, isMaster: boolean) =>
  isMaster ? courses : courses.filter((c) => statusOf(c, s) !== "hidden");
/** May this user open the lesson? Master always; otherwise it must not be hidden, and
 *  a course it belongs to must be Live (lessons in no course are always open). */
export function lessonOpenFor(lessonId: string, courses: Course[], s: CourseSettings, isMaster: boolean): boolean {
  if (isMaster) return true;
  const id = lessonId.replace(/^custom-of-/, "");
  if (s.hiddenLessons.includes(id)) return false;
  const owners = courses.filter((c) => c.lessonIds.includes(id));
  return owners.length === 0 || owners.some((c) => statusOf(c, s) === "live");
}
