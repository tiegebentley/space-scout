"use client";
// One course tile (icon, title, level, progress). Used on the category pages.
import Link from "next/link";
import { clsx } from "clsx";
import { LESSONS, canAccessCourse } from "@/data/lessons";
import type { Course } from "@/types/lessons";
import { levelOf, useCourseSettings, visibleLessonIds } from "@/lib/courseSettings";

const LEVEL_BADGE: Record<string, string> = {
  beginner: "bg-[#2B8A4E] text-white",
  intermediate: "bg-[#F0B429] text-[#3a2e00]",
  advanced: "bg-[#E0463B] text-white",
};

export function CourseCard({ course: base, completed, isMaster }: { course: Course; completed: string[]; isMaster: boolean }) {
  const settings = useCourseSettings();
  const course = { ...base, level: levelOf(base, settings.levels), lessonIds: visibleLessonIds(base, settings, isMaster) };
  const courseHidden = isMaster && settings.hiddenCourses.includes(base.id);
  const builtIds = course.lessonIds.filter((id) => id in LESSONS);
  const doneCount = builtIds.filter((id) => completed.includes(id) || completed.includes(`custom-of-${id}`)).length;
  const total = course.lessonIds.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  // Coming-soon courses (everything but the Pilot for now) render greyed
  // out and are NOT clickable — a plain div instead of a Link.
  if (course.comingSoon) {
    return (
      <div key={course.id} className="block" aria-disabled>
        <div className="relative h-full min-h-[176px] flex flex-col gap-2 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 opacity-55 cursor-not-allowed select-none">
          <span className="absolute top-2.5 right-2.5 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded bg-[#e8f0e6] text-[#5d6f63]">Coming Soon</span>
          <span className="text-3xl leading-none">{course.icon}</span>
          <h3 className="font-[Fredoka] font-semibold text-base text-[#16241c] leading-tight">{course.title}</h3>
          <span className={clsx("self-start text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded", LEVEL_BADGE[course.level])}>
            {course.level}
          </span>
          {/* Same footer height as the progress bar on open courses, so every card matches. */}
          <div className="mt-auto pt-1">
            <div className="w-full bg-[#e8f0e6] rounded-full h-1.5" />
            <p className="text-[10px] font-bold text-[#5d6f63] mt-1">{course.lessonIds.length} lessons</p>
          </div>
        </div>
      </div>
    );
  }

  // Access gate: only the 5v5 Pilot is open to non-admins right now.
  // Every other course renders locked (greyed, not clickable) unless
  // the viewer is the master/admin.
  if (!canAccessCourse(course.id, isMaster)) {
    return (
      <div key={course.id} className="block" aria-disabled>
        <div className="relative h-full min-h-[176px] flex flex-col gap-2 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 opacity-55 cursor-not-allowed select-none">
          <span className="absolute top-2.5 right-2.5 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded bg-[#e8f0e6] text-[#5d6f63]">🔒 Locked</span>
          <span className="text-3xl leading-none">{course.icon}</span>
          <h3 className="font-[Fredoka] font-semibold text-base text-[#16241c] leading-tight">{course.title}</h3>
          <span className={clsx("self-start text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded", LEVEL_BADGE[course.level])}>
            {course.level}
          </span>
          {/* Same footer height as the progress bar on open courses, so every card matches. */}
          <div className="mt-auto pt-1">
            <div className="w-full bg-[#e8f0e6] rounded-full h-1.5" />
            <p className="text-[10px] font-bold text-[#5d6f63] mt-1">{course.lessonIds.length} lessons</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link key={course.id} href={`/learn/course/${course.id}`} className="block">
      <div className={clsx("relative h-full min-h-[176px] flex flex-col gap-2 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 hover:border-[#2E6FE0] hover:-translate-y-0.5 transition-all cursor-pointer", courseHidden && "opacity-60")}>
        {courseHidden && <span title="Players and coaches don't see this course" className="absolute top-2.5 right-2.5 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded bg-[#fff3e0] text-[#8a5a00]">Hidden</span>}
        <span className="text-3xl leading-none">{course.icon}</span>
        <h3 className="font-[Fredoka] font-semibold text-base text-[#16241c] leading-tight">{course.title}</h3>
        <span className={clsx("self-start text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded", LEVEL_BADGE[course.level])}>
          {course.level}
        </span>
        <div className="mt-auto pt-1">
          <div className="w-full bg-[#e8f0e6] rounded-full h-1.5 overflow-hidden">
            <div className="h-full bg-[#2B8A4E] rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[10px] font-bold text-[#5d6f63] mt-1">{doneCount}/{total} done</p>
        </div>
      </div>
    </Link>
  );
}
