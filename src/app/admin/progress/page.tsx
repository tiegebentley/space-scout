"use client";
// Admin → Progress: every account's lessons completed, scores, and when.
// Completion dates are recorded from Dec 13, 2026 on; older completions show
// without a date ("before tracking").
import { BackButton } from "@/components/ui/BackButton";
import { useEffect, useMemo, useState } from "react";
import { clsx } from "clsx";
import { COURSES, LESSONS } from "@/data/lessons";

interface L { id: string; score: number | null; first: string | null; last: string | null }
interface U {
  id: string; name: string | null; email: string | null; role: string; joined: string | null; lastSignIn: string | null;
  status: string; trialEnds: string | null; lessons: L[]; lastCompletion: string | null; lastActive: string | null;
  level: number; matches: number; drills: number;
}
type Sort = "active" | "lessons" | "recent" | "name";

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");
const ago = (iso: string | null) => {
  if (!iso) return "never";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};
const STATUS: Record<string, string> = {
  trial: "bg-[#e8f0fd] text-[#2E6FE0]", paid: "bg-[#e6f5ea] text-[#1F6E3D]", expired: "bg-[#fdecea] text-[#E0463B]",
  comped: "bg-[#fff3e0] text-[#8a5a00]", staff: "bg-[#eef0ee] text-[#5d6f63]",
};
const courseOf = (id: string) => COURSES.find((c) => c.lessonIds.includes(id));

export default function AdminProgressPage() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("active");
  const [open, setOpen] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);

  useEffect(() => {
    fetch("/api/admin/progress").then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error ?? "Couldn't load"); else { setUsers(j.users); setLoadedAt(Date.now()); }
    });
  }, []);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const xs = (users ?? []).filter((u) => !s || (u.name ?? "").toLowerCase().includes(s) || (u.email ?? "").toLowerCase().includes(s));
    const key = (u: U) => sort === "lessons" ? -u.lessons.length : sort === "recent" ? -(new Date(u.lastCompletion ?? 0).getTime())
      : sort === "name" ? 0 : -(new Date(u.lastActive ?? u.lastSignIn ?? 0).getTime());
    return [...xs].sort((a, b) => sort === "name" ? (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? "") : key(a) - key(b));
  }, [users, q, sort]);

  const week = loadedAt - 7 * 864e5;
  const players = (users ?? []).filter((u) => u.role !== "master");
  const activeWeek = players.filter((u) => u.lastActive && new Date(u.lastActive).getTime() > week).length;
  const totalDone = players.reduce((n, u) => n + u.lessons.length, 0);
  const started = players.filter((u) => u.lessons.length > 0).length;

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-3xl">
        <BackButton href="/admin" label="Admin" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-2 mb-1">Progress</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Lessons completed, scores and activity for every account. Completion dates are tracked from Dec 13, 2026.</p>
        {err && <p className="rounded-lg bg-[#fff3e0] border border-[#f0b657] text-[#8a5a00] text-sm font-bold px-3 py-2 mb-3">{err}</p>}
        {!users && !err && <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>}
        {users && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {[["Players", players.length], ["Active this week", activeWeek], ["Started a lesson", started], ["Lessons completed", totalDone]].map(([k, v]) => (
                <div key={k as string} className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#5d6f63]">{k}</p>
                  <p className="font-[Fredoka] font-bold text-2xl text-[#16241c]">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email"
                className="flex-1 min-w-[180px] rounded-xl border-2 border-[#e5ece3] bg-white px-3 py-2 text-sm font-semibold" />
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-xl border-2 border-[#e5ece3] bg-white px-3 py-2 text-sm font-bold">
                <option value="active">Last active</option><option value="recent">Last completion</option>
                <option value="lessons">Most lessons</option><option value="name">Name</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              {list.map((u) => {
                const isOpen = open === u.id;
                const groups = new Map<string, L[]>();
                for (const l of u.lessons) { const c = courseOf(l.id)?.title ?? "Other"; groups.set(c, [...(groups.get(c) ?? []), l]); }
                return (
                  <div key={u.id} className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm">
                    <button onClick={() => setOpen(isOpen ? null : u.id)} className="w-full text-left p-3 flex flex-wrap items-center gap-x-4 gap-y-1 cursor-pointer">
                      <div className="flex-1 min-w-[160px]">
                        <p className="font-bold text-[#16241c] text-sm">{u.name || u.email || "Unnamed"}
                          <span className={clsx("ml-2 align-middle text-[9px] font-extrabold uppercase tracking-wide rounded px-1.5 py-0.5", STATUS[u.status] ?? STATUS.staff)}>{u.status}</span></p>
                        <p className="text-[11px] font-semibold text-[#5d6f63]">{u.email}{u.status === "trial" && u.trialEnds ? ` · trial ends ${fmt(u.trialEnds)}` : ""}</p>
                      </div>
                      <Stat k="Lessons" v={String(u.lessons.length)} />
                      <Stat k="Last completion" v={u.lastCompletion ? ago(u.lastCompletion) : u.lessons.length ? "before tracking" : "—"} />
                      <Stat k="Last active" v={ago(u.lastActive ?? u.lastSignIn)} />
                      <span className="text-[#5d6f63] font-bold">{isOpen ? "▴" : "▾"}</span>
                    </button>
                    {isOpen && (
                      <div className="border-t border-[#e5ece3] p-3 text-sm">
                        <p className="text-[11px] font-bold text-[#5d6f63] mb-2">
                          Joined {fmt(u.joined)} · last sign-in {fmt(u.lastSignIn)} · level {u.level} · {u.matches} games · {u.drills} drills
                        </p>
                        {u.lessons.length === 0 && <p className="text-sm font-semibold text-[#5d6f63]">No lessons completed yet.</p>}
                        {[...groups.entries()].map(([course, ls]) => (
                          <div key={course} className="mb-2">
                            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1F6E3D] mb-1">{course}</p>
                            {ls.sort((a, b) => (b.last ?? "").localeCompare(a.last ?? "")).map((l) => (
                              <div key={l.id} className="flex items-center gap-3 py-1 border-b border-[#f0f3ef] last:border-0">
                                <span className="flex-1 font-semibold text-[#16241c]">{LESSONS[l.id]?.title ?? l.id}</span>
                                <span className="w-14 text-right font-bold text-[#33433a]">{l.score != null ? `${Math.round(l.score)}%` : "—"}</span>
                                <span className="w-32 text-right text-[12px] font-semibold text-[#5d6f63]">{l.last ? fmt(l.last) : "before tracking"}</span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="text-right">
      <p className="text-[9px] font-extrabold uppercase tracking-wide text-[#5d6f63]">{k}</p>
      <p className="text-sm font-bold text-[#16241c]">{v}</p>
    </div>
  );
}
