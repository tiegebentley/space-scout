"use client";
// Learn home. Filter chips (All · 3v3 · 5v5 · 7v7 · Positions) sit on top:
//   All      → the four category tiles (tap one = pick that chip)
//   a chip   → that category's course cards, then any custom lessons filed there
// The choice lives in the URL (?cat=5v5) so "← 5v5" from a course returns to it.
// Lessons the author built themselves are listed under All with Edit/Delete.
import { Suspense } from "react";
import { BackButton } from "@/components/ui/BackButton";
import Link from "next/link";
import { CategoryChips, CategoryTile, CategoryBlurb, useCategoryParam } from "@/components/ui/Categories";
import { CourseCard } from "@/components/lessons/CourseCard";
import { statusOf, useCourseSettings, visibleCourses, visibleLessonIds } from "@/lib/courseSettings";
import { COURSES, COURSE_CATEGORIES, isEditOfBuiltin } from "@/data/lessons";
import { useGameStore } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";

function Learn() {
  const courseSettings = useCourseSettings();
  const completed = useGameStore((s) => s.progress.completedLessons) ?? [];
  const customLessons = useGameStore((s) => s.customLessons) ?? [];
  const deleteCustomLesson = useGameStore((s) => s.deleteCustomLesson);
  const { can, role } = useAuth();
  const [cat, pickCat] = useCategoryParam(COURSE_CATEGORIES.map((c) => c.id));
  const group = COURSE_CATEGORIES.find((c) => c.id === cat) ?? null;
  // Edits of built-in lessons show inside their course (as the active version),
  // so don't also list them here — only show genuinely standalone custom lessons.
  const ownLessons = customLessons.filter((l) => !isEditOfBuiltin(l.id));
  const canAuthor = can("lesson:createCustom");

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <BackButton href="/" label="Home" />
        </div>
        <div className="flex items-center justify-between mb-1">
          <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c]">Learn</h1>
          {canAuthor && <Link href="/author" className="rounded-xl bg-[#2E6FE0] text-white text-xs font-extrabold px-3 py-2">+ Create lesson</Link>}
        </div>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Pick a category, then a course. Each lesson ends in a live game.</p>

        <CategoryChips label="Course categories" items={COURSE_CATEGORIES.map((c) => [c.id, c.title])} value={cat} onPick={pickCat} />

        {group && (() => {
          const courses = visibleCourses(COURSES.filter((c) => c.category === group.id), courseSettings, role === "master");
          const extra = ownLessons.filter((l) => l.learnCategory === group.id);
          return (
            <section className="mb-8">
              <CategoryBlurb>{group.blurb}</CategoryBlurb>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {courses.map((course) => <CourseCard key={course.id} course={course} completed={completed} isMaster={role === "master"} />)}
              </div>
              {extra.length > 0 && (
                <div className="mt-6">
                  <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2">More {group.title} lessons</h2>
                  <div className="flex flex-col gap-2">
                    {extra.map((l) => (
                      <Link key={l.id} href={`/learn/${l.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[rgba(20,60,35,.1)] shadow-sm px-4 py-3 hover:border-[#2E6FE0]">
                        <span className="text-sm font-bold text-[#16241c] truncate">{l.title}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-[#5d6f63]">{completed.includes(l.id) ? "✓ done" : `${l.steps.length} steps`}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })()}

        {/* All: the category tiles. Tapping one picks its chip. */}
        {!group && <div className="grid grid-cols-2 gap-3 mb-8">
          {COURSE_CATEGORIES.map((g) => {
            const courses = visibleCourses(COURSES.filter((c) => c.category === g.id), courseSettings, role === "master");
            const ids = courses.filter((c) => statusOf(c, courseSettings) === "live").flatMap((c) => visibleLessonIds(c, courseSettings, role === "master"));
            const done = ids.filter((id) => completed.includes(id) || completed.includes(`custom-of-${id}`)).length;
            if (!courses.length && role !== "master") return null; // nothing to show yet (e.g. a hidden new format)
            return (
              <CategoryTile key={g.id} href={`/learn?cat=${g.id}`} icon={g.icon} title={g.title}
                sub={`${courses.length} course${courses.length === 1 ? "" : "s"}`}
                progress={{ done, total: ids.length, noun: "lessons done" }} />
            );
          })}
        </div>}

        {/* Your custom lessons */}
        {!group && ownLessons.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xl">✏️</span>
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#16241c]">{canAuthor ? "Lessons you built" : "More lessons"}</h2>
            </div>
            <div className="flex flex-col gap-2">
              {ownLessons.map((l) => (
                <div key={l.id} className="flex items-center gap-2 rounded-xl bg-white border border-[rgba(20,60,35,.1)] shadow-sm px-4 py-3">
                  <Link href={`/learn/${l.id}`} className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#16241c] truncate">{l.title}</p>
                    <p className="text-[11px] font-semibold text-[#5d6f63]">{COURSE_CATEGORIES.find((c) => c.id === l.learnCategory)?.title ?? "No category"} · {l.steps.filter((s) => s.kind === "scenario").length} scenarios{completed.includes(l.id) ? " · ✓ done" : ""}</p>
                  </Link>
                  {can("lesson:editOwnCustom") && <>
                    <Link href={`/author?edit=${l.id}`} className="shrink-0 rounded-lg bg-[#2E6FE0] text-white text-[11px] font-extrabold px-2.5 py-1.5">Edit</Link>
                    <button
                      onClick={() => { if (confirm(`Delete "${l.title}"?`)) deleteCustomLesson(l.id); }}
                      className="shrink-0 rounded-lg bg-white border border-[rgba(20,60,35,.15)] text-[#E0463B] text-[11px] font-extrabold px-2.5 py-1.5 cursor-pointer"
                    >Delete</button>
                  </>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function LearnPage() {
  return (
    <Suspense fallback={<main className="flex-1 p-4" />}>
      <Learn />
    </Suspense>
  );
}
