"use client";
// Master-only: set each course's level (the Beginner / Intermediate / Advanced tag
// players see on the course card and course page).
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";
import { COURSES, COURSE_CATEGORIES } from "@/data/lessons";
import { COURSE_LEVELS, setCourseLevelsCache, type CourseLevel } from "@/lib/courseSettings";

const STYLE: Record<CourseLevel, string> = {
  beginner: "bg-[#2B8A4E] border-[#2B8A4E] text-white",
  intermediate: "bg-[#F0B429] border-[#F0B429] text-[#3a2e00]",
  advanced: "bg-[#E0463B] border-[#E0463B] text-white",
};

export default function CourseLevelsAdmin() {
  const [levels, setLevels] = useState<Record<string, CourseLevel> | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    fetch("/api/admin/courses").then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setLevels(j.levels))).catch(() => setErr("Couldn't load courses"));
  }, []);

  async function set(courseId: string, level: CourseLevel) {
    setBusy(courseId); setErr(""); setSaved("");
    const r = await fetch("/api/admin/courses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId, level }) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(j.error ?? "Couldn't save");
    setLevels(j.levels); setCourseLevelsCache(j.levels);
    setSaved(courseId);
  }

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-4"><BackButton href="/admin" label="Manage users" /></div>
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mb-1">Course levels</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Set the level tag players see on each course. Changes show for everyone right away.</p>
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
                  return (
                    <div key={c.id} className="rounded-xl bg-white border border-[rgba(20,60,35,.1)] px-3 py-2.5 flex flex-wrap items-center gap-2">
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
                      </div>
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
