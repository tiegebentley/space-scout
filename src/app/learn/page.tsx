"use client";
// Learn home. Filter chips (All · 3v3 · 5v5 · 7v7 · Positions) sit on top:
//   All      → the four category tiles (tap one = pick that chip)
//   a chip   → that category's course cards, then any custom lessons filed there
// The choice lives in the URL (?cat=5v5) so "← 5v5" from a course returns to it.
// Lessons the author built themselves are listed under All with Edit/Delete.
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BackButton } from "@/components/ui/BackButton";
import Link from "next/link";
import { clsx } from "clsx";
import { CourseCard } from "@/components/lessons/CourseCard";
import { COURSES, COURSE_CATEGORIES, isEditOfBuiltin } from "@/data/lessons";
import { useGameStore } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";

function Learn() {
  const completed = useGameStore((s) => s.progress.completedLessons) ?? [];
  const customLessons = useGameStore((s) => s.customLessons) ?? [];
  const deleteCustomLesson = useGameStore((s) => s.deleteCustomLesson);
  const { can, role } = useAuth();
  const router = useRouter();
  const q = useSearchParams();
  const group = COURSE_CATEGORIES.find((c) => c.id === q.get("cat")) ?? null;
  const cat = group?.id ?? "all";
  const pickCat = (id: string) => router.replace(id === "all" ? "/learn" : `/learn?cat=${id}`, { scroll: false });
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

        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 mb-5" role="tablist" aria-label="Course categories">
          {([["all", "All"], ...COURSE_CATEGORIES.map((c) => [c.id, c.title])] as [string, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={cat === id} onClick={() => pickCat(id)}
              className={clsx("shrink-0 rounded-full px-4 py-2 text-sm font-extrabold border-2 transition-colors cursor-pointer",
                cat === id ? "bg-[#1F6E3D] border-[#1F6E3D] text-white" : "bg-white border-[rgba(20,60,35,.15)] text-[#33433a] hover:border-[#2B8A4E]")}>
              {label}
            </button>
          ))}
        </div>

        {group && (() => {
          const courses = COURSES.filter((c) => c.category === group.id);
          const extra = ownLessons.filter((l) => l.learnCategory === group.id);
          return (
            <section className="mb-8">
              <p className="text-[13px] font-semibold text-[#5d6f63] mb-3">{group.blurb}</p>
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
            const courses = COURSES.filter((c) => c.category === g.id);
            const ids = courses.filter((c) => !c.comingSoon).flatMap((c) => c.lessonIds);
            const done = ids.filter((id) => completed.includes(id) || completed.includes(`custom-of-${id}`)).length;
            const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
            return (
              <Link key={g.id} href={`/learn?cat=${g.id}`} scroll={false} className="block">
                <div className="h-full flex flex-col gap-1.5 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 hover:border-[#2E6FE0] hover:-translate-y-0.5 transition-all cursor-pointer">
                  <span className="text-4xl leading-none">{g.icon}</span>
                  <h2 className="font-[Fredoka] font-bold text-xl text-[#16241c] mt-1">{g.title}</h2>
                  <p className="text-[12px] font-semibold text-[#5d6f63] leading-snug">{courses.length} course{courses.length === 1 ? "" : "s"}</p>
                  <div className="mt-auto pt-2">
                    <div className="w-full bg-[#e8f0e6] rounded-full h-1.5 overflow-hidden">
                      <div className="h-full bg-[#2B8A4E] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[10px] font-bold text-[#5d6f63] mt-1">{done}/{ids.length} lessons done</p>
                  </div>
                </div>
              </Link>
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
