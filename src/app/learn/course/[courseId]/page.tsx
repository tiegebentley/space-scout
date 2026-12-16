"use client";
// Course detail — the lesson list for one course (reached from a course card on
// /learn). Built lessons are playable; others show "coming soon". Built-in
// lessons carry an Edit button that forks an editable copy into the author.
import { BackButton } from "@/components/ui/BackButton";
import { use, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { COURSE_LEVELS, COURSE_STATUSES, levelOf, normalizeSettings, setCourseSettingsCache, statusOf, useCourseSettings, type CourseLevel } from "@/lib/courseSettings";
import { COURSES, COURSE_CATEGORIES, LESSONS, resolveLesson, editedIdFor } from "@/data/lessons";
import { useGameStore } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";

const LEVEL_STYLES: Record<string, string> = {
  beginner: "text-[#2B8A4E]",
  intermediate: "text-[#B07E00]",
  advanced: "text-[#E0463B]",
};

export default function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const settings = useCourseSettings();
  const levels = settings.levels;
  const [busy, setBusy] = useState("");
  const [saveErr, setSaveErr] = useState("");
  // Master-only: change the course level / hide a lesson right here (same API as Manage Users → Courses).
  async function saveSetting(key: string, body: object) {
    setBusy(key); setSaveErr("");
    const r = await fetch("/api/admin/courses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) { setSaveErr(j.error ?? "Couldn't save"); return; }
    setCourseSettingsCache(normalizeSettings(j));
  }
  const { courseId } = use(params);
  const completed = useGameStore((s) => s.progress.completedLessons) ?? [];
  const customLessons = useGameStore((s) => s.customLessons) ?? [];
  const deleteCustomLesson = useGameStore((s) => s.deleteCustomLesson);
  const { can, role } = useAuth();
  const isMaster = role === "master";
  const course = COURSES.find((c) => c.id === courseId);

  if (!course) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <p className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-2">Course not found</p>
        <Link href="/learn" className="rounded-xl bg-[#2E6FE0] text-white font-bold px-5 py-2.5 text-sm">← Back to courses</Link>
      </main>
    );
  }

  // Coming-soon courses are locked for coaches & players (the card isn't even
  // clickable for them); the master can still preview to author/manage. This
  // guards direct-URL access.
  if (statusOf(course, settings) === "coming-soon" && !isMaster) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <span className="text-4xl mb-3">{course.icon}</span>
        <p className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-1">{course.title}</p>
        <span className="text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded bg-[#e8f0e6] text-[#5d6f63] mb-3">Coming Soon</span>
        <p className="text-sm font-semibold text-[#5d6f63] max-w-xs mb-5">This course isn&apos;t available yet. Start with the 5v5 Pilot Course.</p>
        <Link href="/learn" className="rounded-xl bg-[#2E6FE0] text-white font-bold px-5 py-2.5 text-sm">← Back to courses</Link>
      </main>
    );
  }

  // Hidden by the admin: players and coaches get the locked screen below too.
  const status = statusOf(course, settings);
  const courseHidden = status === "hidden";
  // Access gate (direct-URL guard): only the 5v5 Pilot is open to non-admins
  // right now. Non-master users hitting any other course URL get a locked screen.
  if (courseHidden && !isMaster) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <span className="text-4xl mb-3">🔒</span>
        <p className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-1">{course.title}</p>
        <span className="text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded bg-[#e8f0e6] text-[#5d6f63] mb-3">Locked</span>
        <p className="text-sm font-semibold text-[#5d6f63] max-w-xs mb-5">This course isn&apos;t available on your account yet. Start with the 5v5 Pilot Course.</p>
        <Link href="/learn" className="rounded-xl bg-[#2E6FE0] text-white font-bold px-5 py-2.5 text-sm">← Back to courses</Link>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-xl">
        <BackButton href={`/learn?cat=${course.category}`} label={COURSE_CATEGORIES.find((c) => c.id === course.category)?.title ?? "Learn"} />
        <div className="flex items-center gap-2 mt-2 mb-1">
          <span className="text-2xl">{course.icon}</span>
          <h1 className="font-[Fredoka] font-bold text-2xl text-[#16241c]">{course.title}</h1>
          {isMaster ? (
            <select value={levelOf(course, levels)} disabled={busy === "level"} aria-label="Course level (only you can change this)"
              onChange={(e) => saveSetting("level", { courseId: course.id, level: e.target.value as CourseLevel })}
              className={clsx("text-[10px] font-extrabold uppercase tracking-wide bg-white border border-[rgba(20,60,35,.2)] rounded px-1 py-0.5 cursor-pointer", LEVEL_STYLES[levelOf(course, levels)])}>
              {COURSE_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          ) : (
            <span className={clsx("text-[10px] font-extrabold uppercase tracking-wide", LEVEL_STYLES[levelOf(course, levels)])}>{levelOf(course, levels)}</span>
          )}
        </div>
        <p className="text-sm font-semibold text-[#5d6f63] mb-5">{course.description}</p>
        {isMaster && (
          <div className="-mt-3 mb-4 flex items-center gap-2 flex-wrap">
            <div role="group" aria-label="Course status" className="inline-flex rounded-lg border border-[rgba(20,60,35,.15)] bg-white overflow-hidden">
              {COURSE_STATUSES.map((st) => (
                <button key={st.id} onClick={() => status !== st.id && saveSetting("course", { courseId: course.id, status: st.id })} disabled={busy === "course"} aria-pressed={status === st.id}
                  className={clsx("text-[11px] font-extrabold px-2.5 py-1.5 cursor-pointer disabled:opacity-50",
                    status === st.id ? (st.id === "live" ? "bg-[#2B8A4E] text-white" : st.id === "hidden" ? "bg-[#f0b657] text-[#3a2e00]" : "bg-[#5d6f63] text-white") : "text-[#5d6f63]")}>
                  {st.label}
                </button>
              ))}
            </div>
            <p className="flex-1 min-w-[180px] text-[11px] font-bold text-[#5d6f63]">Only you see these controls. Players and coaches can open Live courses only; Coming soon shows greyed out; Hidden doesn&apos;t show at all.</p>
          </div>
        )}
        {saveErr && <p className="mb-3 rounded-lg bg-[#fff3e0] border border-[#f0b657] text-[#8a5a00] text-xs font-bold px-3 py-2">{saveErr}</p>}

        <div className="flex flex-col gap-2">
          {course.lessonIds.filter((id) => isMaster || !settings.hiddenLessons.includes(id)).map((id) => {
            const hidden = settings.hiddenLessons.includes(id);
            const built = id in LESSONS;
            // Render the ACTIVE version: your saved in-app edit wins over the
            // shipped built-in, so the course shows what you last saved.
            const lesson = resolveLesson(id, customLessons);
            const edited = built && customLessons.some((l) => l.id === editedIdFor(id));
            const done = completed.includes(id) || completed.includes(editedIdFor(id));
            const title = lesson?.title ?? prettifyId(id);

            if (!built && !lesson) {
              return (
                <div key={id} className="flex items-center justify-between rounded-xl bg-[#f3f5f3] border border-[rgba(20,60,35,.08)] px-4 py-3 opacity-60">
                  <span className="text-sm font-bold text-[#5d6f63]">{title}</span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#9aa79f]">Coming soon</span>
                </div>
              );
            }
            return (
              <div key={id} className="flex items-center gap-2 rounded-xl bg-white border border-[rgba(20,60,35,.1)] shadow-sm px-4 py-3">
                <Link href={`/learn/${id}`} className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#16241c]">
                    {title}
                    {edited && can("lesson:editBuiltin") && <span className="ml-2 align-middle text-[9px] font-extrabold uppercase tracking-wide text-[#2B8A4E] bg-[#2B8A4E14] rounded px-1.5 py-0.5">Your edit</span>}
                    {hidden && <span title="Players and coaches don't see this lesson" className="ml-2 align-middle text-[9px] font-extrabold uppercase tracking-wide text-[#8a5a00] bg-[#fff3e0] rounded px-1.5 py-0.5">Hidden</span>}
                  </p>
                  {lesson?.description && <p className="text-[11px] font-semibold text-[#5d6f63]">{lesson.description}</p>}
                </Link>
                {done && <span className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#2B8A4E] text-white text-sm font-bold">✓</span>}
                {/* Release review (master only): approve a hidden lesson so the scheduled release can publish it. */}
                {isMaster && hidden && (() => {
                  const ok = settings.approvedLessons.includes(id);
                  const when = settings.releaseDates[id];
                  const label = when ? new Date(when + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "";
                  return (
                    <button onClick={() => saveSetting("ap:" + id, { lessonId: id, approved: !ok })} disabled={busy === "ap:" + id}
                      title={ok ? "Approved for release. Tap to take the approval back." : "Approve this lesson for its scheduled release"}
                      className={clsx("shrink-0 rounded-lg border text-[11px] font-extrabold px-2.5 py-1.5 cursor-pointer disabled:opacity-50 text-left leading-tight",
                        ok ? "bg-[#2B8A4E] border-[#2B8A4E] text-white" : "bg-white border-[#2B8A4E] text-[#2B8A4E]")}>
                      {ok ? "✓ Approved" : "Approve"}{label && <span className="block text-[9px] font-bold opacity-80">Out {label}</span>}
                    </button>
                  );
                })()}
                {/* Editing a program lesson is master-only. */}
                {isMaster && (
                  <button onClick={() => saveSetting(id, { lessonId: id, hidden: !hidden })} disabled={busy === id}
                    title={hidden ? "Show this lesson to players and coaches" : "Hide this lesson from players and coaches"}
                    className={clsx("shrink-0 rounded-lg border text-[11px] font-extrabold px-2.5 py-1.5 cursor-pointer disabled:opacity-50",
                      hidden ? "bg-[#fff3e0] border-[#f0b657] text-[#8a5a00]" : "bg-white border-[rgba(20,60,35,.15)] text-[#5d6f63]")}>
                    {hidden ? "Show" : "Hide"}
                  </button>
                )}
                {/* Drop your saved edit so the lesson follows the shipped version again. */}
                {edited && can("lesson:editBuiltin") && (
                  <button onClick={() => { if (confirm(`Reset "${title}" to the original? Your saved edit of this lesson will be removed.`)) deleteCustomLesson(editedIdFor(id)); }}
                    title="Remove your saved edit and use the original lesson"
                    className="shrink-0 rounded-lg bg-white border border-[rgba(20,60,35,.15)] text-[#8a5a00] text-[11px] font-extrabold px-2.5 py-1.5 cursor-pointer">Reset</button>
                )}
                {can("lesson:editBuiltin") && (
                  <Link href={`/author?edit=${id}`} title="Edit this lesson" className="shrink-0 rounded-lg bg-white border border-[rgba(20,60,35,.15)] text-[#2E6FE0] text-[11px] font-extrabold px-2.5 py-1.5">Edit</Link>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

function prettifyId(id: string): string {
  return id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
