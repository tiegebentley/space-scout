"use client";
// Master-only feedback inbox: lesson ratings, trial feedback forms and reviews.
// Reviews whose author allowed sharing can be published to the website's
// "What families say" section (testimonials.json in the site-public bucket).
import { useEffect, useMemo, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";
import { FORM_QUESTIONS } from "@/lib/feedbackQuestions";

interface Entry {
  path: string; kind: "lesson" | "form" | "review"; createdAt: string; email: string | null; name: string | null;
  rating?: number; answers: Record<string, string>;
  share?: { ok: boolean; displayName: string; relation: string; ageGroup?: string }; published?: boolean;
}
const TABS = [["review", "Reviews"], ["form", "Feedback forms"], ["lesson", "Lesson ratings"]] as const;
const LABEL: Record<string, string> = { ...FORM_QUESTIONS, lesson: "Lesson", score: "Score", comment: "Comment", review: "Review" };
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function FeedbackInbox() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [tab, setTab] = useState<Entry["kind"]>("review");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    fetch("/api/admin/feedback").then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setEntries(j.entries))).catch(() => setErr("Couldn't load feedback"));
  }, []);
  const shown = useMemo(() => (entries ?? []).filter((e) => e.kind === tab), [entries, tab]);

  async function publish(e: Entry, published: boolean) {
    setBusy(e.path); setErr("");
    const r = await fetch("/api/admin/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: e.path, published }) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(j.error ?? "Couldn't update");
    setEntries((xs) => (xs ?? []).map((x) => (x.path === e.path ? { ...x, published } : x)));
  }

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-3xl">
        <div className="mb-4"><BackButton href="/admin" label="Manage users" /></div>
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mb-1">Feedback</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Reply to everyone within 24 hours. Published reviews show on the website with a note that reviewers got a free month.</p>
        <div className="flex gap-2 mb-4">
          {TABS.map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className={clsx("rounded-xl px-3 py-2 text-sm font-extrabold border-2", tab === k ? "bg-[#16241c] text-white border-[#16241c]" : "bg-white text-[#16241c] border-[#e5ece3]")}>
              {label} ({(entries ?? []).filter((e) => e.kind === k).length})
            </button>
          ))}
        </div>
        {err && <div className="rounded-xl bg-[#fdecea] text-[#E0463B] font-bold text-sm p-3 mb-4">{err}</div>}
        {!entries && !err && <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>}
        {entries && shown.length === 0 && <p className="text-sm font-bold text-[#5d6f63]">Nothing here yet.</p>}
        {shown.map((e) => (
          <div key={e.path} className="rounded-2xl bg-white border-2 border-[#e5ece3] p-4 mb-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-sm font-extrabold text-[#16241c]">
                {e.name || e.email || "Unknown"}{" "}
                {e.email && <a className="text-[#2E6FE0]" href={`mailto:${e.email}?subject=${encodeURIComponent("Thanks for your feedback")}`}>Reply</a>}
              </div>
              <div className="text-xs font-bold text-[#5d6f63]">{when(e.createdAt)}</div>
            </div>
            {typeof e.rating === "number" && <div className="text-[#E0A500] text-lg leading-none mb-2">{"★".repeat(e.rating)}<span className="text-[#d5ddd3]">{"★".repeat(5 - e.rating)}</span></div>}
            {Object.entries(e.answers).filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="mb-2">
                {e.kind !== "review" && <div className="text-xs font-bold text-[#5d6f63]">{LABEL[k] ?? k}</div>}
                <div className="text-sm font-semibold text-[#16241c] whitespace-pre-wrap">{v}</div>
              </div>
            ))}
            {e.kind === "review" && (
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[#e5ece3]">
                <span className="text-xs font-bold text-[#5d6f63]">
                  {e.share?.ok ? `Can be shared as “${e.share.displayName}, ${e.share.relation}${e.share.ageGroup ? ` · ${e.share.ageGroup}` : ""}”${e.share.relation === "Player" ? " · written by a player: check with a parent before publishing" : ""}` : "Private: asked to keep it off the website"}
                </span>
                {e.share?.ok && (
                  <button disabled={busy === e.path} onClick={() => publish(e, !e.published)}
                    className={clsx("rounded-xl px-3 py-2 text-xs font-extrabold disabled:opacity-50", e.published ? "bg-[#eafaef] text-[#1F6E3D]" : "bg-[#2E6FE0] text-white")}>
                    {e.published ? "✓ On website — unpublish" : "Publish to website"}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
