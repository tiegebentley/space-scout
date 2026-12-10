"use client";
// Master-only: set each course's level (the Beginner / Intermediate / Advanced tag
// players see on the course card and course page) and hide lessons from players
// and coaches.
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";
import { COURSES, COURSE_CATEGORIES, LESSONS } from "@/data/lessons";
import { COURSE_LEVELS, normalizeSettings, setCourseSettingsCache, type CourseLevel, type CourseSettings } from "@/lib/courseSettings";

const STYLE: Record<CourseLevel, string> = {
  beginner: "bg-[#2B8A4E] border-[#2B8A4E] text-white",
  intermediate: "bg-[#F0B429] border-[#F0B429] text-[#3a2e00]",
  advanced: "bg-[#E0463B] border-[#E0463B] text-white",
};

export default function CourseLevelsAdmin() {
  const [settings, setSettings] = useState<CourseSettings | null>(null);
  const levels = settings?.levels ?? null;
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    fetch("/api/admin/courses").then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setSettings(normalizeSettings(j)))).catch(() => setErr("Couldn't load courses"));
  }, []);

  async function save(key: string, body: object) {
    setBusy(key); setErr(""); setSaved("");
    const r = await fetch("/api/admin/courses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(j.error ?? "Couldn't save");
    const next = normalizeSettings(j);
    setSettings(next); setCourseSettingsCache(next);
    setSaved(key);
  }
  const set = (courseId: string, level: CourseLevel) => save(courseId, { courseId, level });
  const toggleLesson = (lessonId: string, hidden: boolean) => save(lessonId, { lessonId, hidden });

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-4"><BackButton href="/admin" label="Manage users" /></div>
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mb-1">Course levels</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Set the level tag players see on each course, and tap <b>Lessons</b> to hide lessons you don&apos;t want players and coaches to see. Changes show for everyone right away. You still see hidden lessons, marked Hidden.</p>
        {err && <p className="mb-3 rounded-lg bg-[#fff3e0] border border-[#f0b657] text-[#8a5a00] text-xs font-bold px-3 py-2">{err}</p>}
        {!levels && !err && <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>}
        {levels && COURSE_CATEGORIES.map((cat) => {
          const list = COURSES.filter((c) => c.category === cat.id);
          if (!list.length) return null;
          return (
            <section key={cat.id} className="mb-5">
              <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2"><span aria-hidden>{cat.icon}</span> {cat.title}</h2>
              <div className="flex flex-col gap-2">
                {list.map((c) => {
                  const cur = levels[c.id] ?? c.level;
                  const nHidden = c.lessonIds.filter((id) => settings!.hiddenLessons.includes(id)).length;
                  return (
                    <div key={c.id} className="rounded-xl bg-white border border-[rgba(20,60,35,.1)]">
                    <div className="px-3 py-2.5 flex flex-wrap items-center gap-2">
                      <span className="text-xl" aria-hidden>{c.icon}</span>
                      <span className="flex-1 min-w-[140px] text-[14px] font-extrabold text-[#16241c]">
                        {c.title}{c.comingSoon && <span className="ml-1.5 text-[10px] font-bold text-[#5d6f63]">(coming soon)</span>}
                        {saved === c.id && <span className="ml-1.5 text-[11px] font-bold text-[#2B8A4E]">✓ Saved</span>}
                      </span>
                      <div className="flex gap-1">
                        {COURSE_LEVELS.map((l) => (
                          <button key={l} disabled={busy === c.id} onClick={() => cur !== l && set(c.id, l)} aria-pressed={cur === l}
                            className={clsx("rounded-lg border-2 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide cursor-pointer disabled:opacity-50",
                              cur === l ? STYLE[l] : "bg-white border-[rgba(20,60,35,.15)] text-[#5d6f63] hover:border-[#2E6FE0]")}>
                            {l}
                          </button>
                        ))}
                        <button onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}
                          className="rounded-lg border-2 border-[rgba(20,60,35,.15)] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#2E6FE0] cursor-pointer">
                          Lessons{nHidden ? ` · ${nHidden} hidden` : ""} {open === c.id ? "▴" : "▾"}
                        </button>
                      </div>
                    </div>
                    {open === c.id && (
                      <div className="border-t border-[rgba(20,60,35,.08)] px-3 py-2 flex flex-col gap-1.5">
                        {c.lessonIds.map((id) => {
                          const hidden = settings!.hiddenLessons.includes(id);
                          return (
                            <div key={id} className="flex items-center gap-2">
                              <span className={clsx("flex-1 min-w-0 text-[13px] font-bold", hidden ? "text-[#9aa79f] line-through" : "text-[#16241c]")}>
                                {LESSONS[id]?.title ?? id}{!(id in LESSONS) && <span className="ml-1 text-[10px] font-bold text-[#9aa79f] no-underline">(not built yet)</span>}
                                {saved === id && <span className="ml-1.5 text-[11px] font-bold text-[#2B8A4E] no-underline">✓ Saved</span>}
                              </span>
                              <button disabled={busy === id} onClick={() => toggleLesson(id, !hidden)} aria-pressed={!hidden}
                                className={clsx("shrink-0 w-[86px] rounded-lg border-2 px-2 py-1 text-[11px] font-extrabold cursor-pointer disabled:opacity-50",
                                  hidden ? "bg-[#fff3e0] border-[#f0b657] text-[#8a5a00]" : "bg-[#2B8A4E14] border-[#2B8A4E55] text-[#1e5e36]")}>
                                {hidden ? "Hidden" : "Shown"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
