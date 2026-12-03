"use client";
// Learn home — a GRID of course cards (lab style). Click a course to open its
// lesson list at /learn/course/<id>. Authored lessons get their own "Your
// Lessons" section with Edit/Delete. Course cards show completion progress.
import { BackButton } from "@/components/ui/BackButton";
import Link from "next/link";
import { COURSES, COURSE_CATEGORIES, isEditOfBuiltin } from "@/data/lessons";
import { useGameStore } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";

export default function LearnPage() {
  const completed = useGameStore((s) => s.progress.completedLessons) ?? [];
  const customLessons = useGameStore((s) => s.customLessons) ?? [];
  const deleteCustomLesson = useGameStore((s) => s.deleteCustomLesson);
  const { can } = useAuth();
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
        <p className="text-sm font-bold text-[#5d6f63] mb-6">Pick a category, then a course. Each lesson ends in a live game.</p>

        {/* Categories: tap one to see its courses. */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          {COURSE_CATEGORIES.map((group) => {
            const courses = COURSES.filter((c) => c.category === group.id);
            const ids = courses.filter((c) => !c.comingSoon).flatMap((c) => c.lessonIds);
            const done = ids.filter((id) => completed.includes(id) || completed.includes(`custom-of-${id}`)).length;
            const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
            return (
              <Link key={group.id} href={`/learn/category/${group.id}`} className="block">
                <div className="h-full flex flex-col gap-1.5 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 hover:border-[#2E6FE0] hover:-translate-y-0.5 transition-all cursor-pointer">
                  <span className="text-4xl leading-none">{group.icon}</span>
                  <h2 className="font-[Fredoka] font-bold text-xl text-[#16241c] mt-1">{group.title}</h2>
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
        </div>

        {/* Your custom lessons */}
        {ownLessons.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xl">✏️</span>
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#16241c]">Your Lessons</h2>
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
