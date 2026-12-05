"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGameStore, LEVEL_NAMES } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";
import { ROLE_LABEL } from "@/lib/auth/roles";

export default function HomePage() {
  const progress = useGameStore((s) => s.progress);
  const { role, displayName, can, signOut } = useAuth();
  const levelName = LEVEL_NAMES[progress.level] || "Grassroots";
  const pct = progress.xpToNext > 0 ? Math.round((progress.xp / progress.xpToNext) * 100) : 0;
  // Next scheduled training (from the coach), shown as a banner.
  const [nextSession, setNextSession] = useState<{ title: string; starts_at: string; teamName: string; location: string | null } | null>(null);
  useEffect(() => {
    fetch("/api/team", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const upcoming = (d?.sessions ?? []).filter((s: { starts_at: string }) => new Date(s.starts_at).getTime() > Date.now());
      setNextSession(upcoming[0] ?? null);
    }).catch(() => {});
  }, []);
  // Trial / subscription status for the plan banner.
  const [plan, setPlan] = useState<{ status: string; trial_ends_at?: string } | null>(null);
  useEffect(() => {
    fetch("/api/billing", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setPlan(d?.access ?? null)).catch(() => {});
  }, []);
  // Put new accounts on the newsletter list right away (once per browser; idempotent server-side).
  useEffect(() => {
    try {
      if (localStorage.getItem("siq_nl_synced")) return;
      fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync" }) })
        .then((r) => { if (r.ok) localStorage.setItem("siq_nl_synced", "1"); }).catch(() => {});
    } catch { /* storage unavailable */ }
  }, []);
  const trialDays = plan?.trial_ends_at ? Math.max(0, Math.ceil((new Date(plan.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;

  return (
    <main className="flex-1 flex p-4">
      {/* m-auto centers when there's room but never pushes the top bar off-screen */}
      <div className="w-full max-w-md m-auto">
        {/* Account bar (top inset handled globally by `main` padding). */}
        <div className="flex items-center justify-between mb-4 text-xs">
          <span className="flex items-center gap-2 min-w-0">
            <Link href="/account" title={`Account & settings${displayName ? ` for ${displayName}` : ""}`}
              className="inline-flex items-center gap-1.5 h-9 pl-2.5 pr-3.5 rounded-full bg-white border-2 border-[#2B8A4E] text-[#1F6E3D] text-sm font-extrabold shadow-sm hover:bg-[#2B8A4E] hover:text-white transition-colors">
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Settings
            </Link>
            {role && <span className="rounded-full bg-[#16241c] text-white px-2 py-0.5 font-extrabold uppercase tracking-wide">{ROLE_LABEL[role]}</span>}
          </span>
          <span className="flex items-center gap-3">
            <Link href="/subscribe" className="font-bold text-[#2E6FE0] hover:underline">
              {plan?.status === "paid" ? "My plan" : role === "coach" || role === "master" ? "Team plan" : plan?.status === "trial" || plan?.status === "expired" ? "Subscribe" : "My plan"}
            </Link>
            <button onClick={() => signOut()} className="font-bold text-[#2E6FE0] hover:underline cursor-pointer">Sign out</button>
          </span>
        </div>

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-b from-[#43c46e] to-[#1F6E3D] text-4xl shadow-lg mb-4">
            &#9917;
          </div>
          <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c]">Soccer IQ Lab</h1>
          <p className="text-sm font-bold text-[#5d6f63] mt-1">Train your soccer brain</p>
        </div>

        {/* Plan banner: trial countdown / trial ended */}
        {plan?.status === "trial" && plan.trial_ends_at && (
          <Link href="/subscribe" className="block mb-4">
            <div className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow ${trialDays <= 3 ? "bg-[#FFC531] text-[#16241c]" : "bg-white border border-[rgba(20,60,35,.1)] text-[#16241c]"}`}>
              <span className="text-[13px] font-extrabold">Free trial · {trialDays} day{trialDays === 1 ? "" : "s"} left</span>
              <span className="text-[12px] font-extrabold text-[#2E6FE0]">Subscribe →</span>
            </div>
          </Link>
        )}
        {plan?.status === "expired" && (
          <Link href="/subscribe" className="block mb-4">
            <div className="rounded-2xl px-4 py-3 bg-[#E0463B] text-white shadow">
              <p className="text-[13px] font-extrabold">Your free trial has ended</p>
              <p className="text-[12px] font-bold opacity-90">Subscribe to keep training →</p>
            </div>
          </Link>
        )}

        {/* Founding-member feedback & review rewards */}
        {(plan?.status === "trial" || plan?.status === "expired") && (
          <Link href="/feedback" className="block mb-4">
            <div className="rounded-2xl px-4 py-3 bg-[#e8f0ff] border-2 border-[#2E6FE0] text-[#16241c] shadow">
              <p className="text-[13px] font-extrabold">Help us build Soccer IQ Lab</p>
              <p className="text-[12px] font-bold text-[#5d6f63]">Share feedback for the founding price ($49.99/yr). Leave a review for a free month. <span className="text-[#2E6FE0]">Go →</span></p>
            </div>
          </Link>
        )}

        {/* Next training banner */}
        {nextSession && (
          <Link href="/team" className="block mb-5">
            <div className="rounded-2xl bg-[#16241c] text-white p-4 shadow-lg">
              <p className="text-[10px] font-extrabold tracking-wide text-[#FFC531]">NEXT TRAINING</p>
              <p className="font-[Fredoka] font-semibold text-lg leading-tight mt-0.5">{nextSession.title}</p>
              <p className="text-[13px] font-bold opacity-90 mt-0.5">
                {new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(nextSession.starts_at))}
                {nextSession.location ? ` · ${nextSession.location}` : ""} · {nextSession.teamName}
              </p>
            </div>
          </Link>
        )}

        {/* Player card */}
        <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-5 mb-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-extrabold tracking-wide text-[#5d6f63]">LEVEL {progress.level + 1}</p>
              <p className="font-[Fredoka] font-semibold text-lg text-[#1F6E3D]">{levelName}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold tracking-wide text-[#5d6f63]">MATCHES</p>
              <p className="font-[Fredoka] font-semibold text-lg">{progress.matchesPlayed}</p>
            </div>
          </div>
          <div className="w-full bg-[#e8f0e6] rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#43c46e] to-[#2B8A4E] rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-[10px] font-bold text-[#5d6f63] mt-1 text-right">
            {progress.xp} / {progress.xpToNext} XP
          </p>

          {/* Skill bars */}
          <div className="grid grid-cols-3 gap-2 mt-4">
            {(Object.entries(progress.skills) as [string, number][]).map(([skill, val]) => (
              <div key={skill} className="text-center">
                <div className="w-full bg-[#e8f0e6] rounded-full h-1.5 overflow-hidden mb-1">
                  <div
                    className="h-full bg-[#2E6FE0] rounded-full"
                    style={{ width: `${val}%` }}
                  />
                </div>
                <p className="text-[9px] font-extrabold tracking-wide text-[#5d6f63] uppercase">
                  {skill.replace(/([A-Z])/g, " $1").trim()}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Game modes */}
        <div className="flex flex-col gap-3">
          <Link href="/learn" className="block">
            <div className="bg-gradient-to-b from-[#3f87ef] to-[#2E6FE0] text-white rounded-2xl p-5 shadow-[0_5px_0_#1b4aa0,0_8px_16px_rgba(0,0,0,.2)] active:translate-y-[3px] active:shadow-[0_2px_0_#1b4aa0] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl">Learn</h2>
              <p className="text-sm font-semibold opacity-90 mt-0.5">Lessons that end in a live game</p>
            </div>
          </Link>

          <Link href="/play" className="block">
            <div className="bg-gradient-to-b from-[#43c46e] to-[#2B8A4E] text-white rounded-2xl p-5 shadow-[0_5px_0_#14502d,0_8px_16px_rgba(0,0,0,.2)] active:translate-y-[3px] active:shadow-[0_2px_0_#14502d] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl">Play Match</h2>
              <p className="text-sm font-semibold opacity-90 mt-0.5">Jump into a 5v5, 3v3, or 7v7</p>
            </div>
          </Link>

          <Link href="/games" className="block">
            <div className="bg-gradient-to-b from-[#ffd84d] to-[#F0B429] text-[#3a2e00] rounded-2xl p-5 shadow-[0_5px_0_#a87a00,0_8px_16px_rgba(0,0,0,.2)] active:translate-y-[3px] active:shadow-[0_2px_0_#a87a00] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl">Rondos &amp; Small-Sided Games</h2>
              <p className="text-sm font-bold opacity-80 mt-0.5">3v1, 4v2, neutrals, bumpers — or build your own</p>
            </div>
          </Link>

          {/* Tactical Drills — coming soon, greyed out & not clickable */}
          <div className="block" aria-disabled>
            <div className="relative bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] opacity-55 cursor-not-allowed select-none">
              <span className="absolute top-3 right-3 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded bg-[#e8f0e6] text-[#5d6f63]">Coming Soon</span>
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#2E6FE0]">Tactical Drills</h2>
              <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">Passing, movement, defending &amp; more</p>
            </div>
          </div>

          <Link href="/team" className="block">
            <div className="bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] active:translate-y-[2px] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#1F6E3D]">Team &amp; Training</h2>
              <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">
                {can("author:open") ? "Your teams, join codes & training schedule" : "Join your team & see upcoming training"}
              </p>
            </div>
          </Link>

          <Link href="/progress" className="block">
            <div className="bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] active:translate-y-[2px] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#B07E00]">My Progress</h2>
              <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">Stats, achievements &amp; skill ratings</p>
            </div>
          </Link>

          <Link href="/account" className="block">
            <div className="bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] active:translate-y-[2px] transition-transform cursor-pointer">
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#2E6FE0]">Account &amp; Plan</h2>
              <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">Your plan &amp; billing, name, email and password</p>
            </div>
          </Link>

          {/* Lesson Builder — coaches & master only */}
          {can("author:open") && (
            <Link href="/author" className="block">
              <div className="bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] active:translate-y-[2px] transition-transform cursor-pointer">
                <h2 className="font-[Fredoka] font-semibold text-xl text-[#7c3aed]">Lesson Builder</h2>
                <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">
                  {role === "master" ? "Author lessons & edit the program" : "Create your own custom lessons"}
                </p>
              </div>
            </Link>
          )}

          {/* Manage Users — master only */}
          {can("roles:manage") && (
            <Link href="/admin" className="block">
              <div className="bg-white text-[#16241c] rounded-2xl p-5 shadow-lg border border-[rgba(20,60,35,.1)] active:translate-y-[2px] transition-transform cursor-pointer">
                <h2 className="font-[Fredoka] font-semibold text-xl text-[#16241c]">Manage Users</h2>
                <p className="text-sm font-semibold text-[#5d6f63] mt-0.5">Set who&apos;s a coach, player, or master</p>
              </div>
            </Link>
          )}
        </div>

        <p className="text-center text-[10px] font-bold text-[#5d6f63]/60 mt-6">
          Soccer IQ Lab v0.1 &middot; Built for youth players
        </p>
      </div>
    </main>
  );
}
