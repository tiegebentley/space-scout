"use client";
// Founding-member trial: the feedback form (earns the founding price at trial
// end) and an in-app review (earns a free month, whatever the rating).
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";
import { FORM_QUESTIONS, RELATIONS, AGE_GROUPS } from "@/lib/feedbackQuestions";

interface Status { feedbackAt: string | null; reviewAt: string | null; reviewRewarded: boolean; foundingCode: string | null; trialEndsAt: string | null; status: string }
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const card = "rounded-2xl bg-white border-2 border-[#e5ece3] p-4 mb-4";
const input = "w-full rounded-xl border-2 border-[#e5ece3] px-3 py-2 text-sm font-semibold text-[#16241c] focus:border-[#2E6FE0] outline-none";
const LONG = new Set(["best", "confusing", "next", "other"]);

export default function FeedbackPage() {
  const [st, setSt] = useState<Status | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [share, setShare] = useState(false);
  const [first, setFirst] = useState("");
  const [relation, setRelation] = useState("Parent");
  const [ageGroup, setAgeGroup] = useState("");
  const [adultOk, setAdultOk] = useState(false);
  const [busy, setBusy] = useState<"" | "form" | "review">("");
  const [msg, setMsg] = useState<{ form?: string; review?: string; err?: string }>({});

  const load = () => fetch("/api/feedback/form").then((r) => r.json()).then((j) => !j.error && setSt(j)).catch(() => {});
  useEffect(() => { load(); }, []);

  async function send(kind: "form" | "review") {
    setBusy(kind); setMsg({});
    const body = kind === "form" ? { kind, answers } : { kind, rating, text, share: share ? { ok: true, displayName: first, relation, ageGroup, adultOk } : { ok: false } };
    const r = await fetch("/api/feedback/form", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setMsg({ err: j.error ?? "Something went wrong. Please try again." });
    if (kind === "form") { setAnswers({}); setMsg({ form: "Thank you! Marcus reads every one of these. Your founding-member price is locked in — we'll send your code when your trial ends." }); }
    else { setText(""); setRating(0); setMsg({ review: j.rewarded ? `Thank you! We've added a free month — your trial now runs to ${day(j.newTrialEnd)}.` : "Thank you for the review!" }); }
    load();
  }

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-4"><BackButton href="/" label="Home" /></div>
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mb-1">Help us build Soccer IQ Lab</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">
          You&apos;re one of our founding members. Tell us what works and what doesn&apos;t, and we&apos;ll thank you for it.
          {st?.trialEndsAt && st.status === "trial" && <> Your free trial runs until <b>{day(st.trialEndsAt)}</b>.</>}
        </p>

        <div className="grid sm:grid-cols-2 gap-3 mb-5">
          <div className={clsx("rounded-2xl p-4 border-2", st?.feedbackAt ? "bg-[#eafaef] border-[#2B8A4E]" : "bg-[#e8f0ff] border-[#2E6FE0]")}>
            <div className="font-extrabold text-[#16241c]">{st?.feedbackAt ? "✓ Founding price earned" : "1. Share feedback"}</div>
            <div className="text-sm font-semibold text-[#5d6f63] mt-1">Fill in the short form below and keep the yearly plan at <b>$49.99</b> instead of $79.99, for as long as you stay subscribed.</div>
            {st?.foundingCode && <div className="mt-2 text-sm font-extrabold text-[#1F6E3D]">Your code: {st.foundingCode} (choose the yearly plan)</div>}
          </div>
          <div className={clsx("rounded-2xl p-4 border-2", st?.reviewRewarded ? "bg-[#eafaef] border-[#2B8A4E]" : "bg-[#fff6e0] border-[#E0A500]")}>
            <div className="font-extrabold text-[#16241c]">{st?.reviewRewarded ? "✓ Free month added" : "2. Leave a review"}</div>
            <div className="text-sm font-semibold text-[#5d6f63] mt-1">Write an honest review and get an extra free month. You get it whatever rating you give.</div>
          </div>
        </div>

        {msg.err && <div className="rounded-xl bg-[#fdecea] text-[#E0463B] font-bold text-sm p-3 mb-4">{msg.err}</div>}

        <section className={card}>
          <h2 className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-3">Feedback form</h2>
          {Object.entries(FORM_QUESTIONS).map(([k, q]) => (
            <label key={k} className="block mb-3">
              <span className="block text-sm font-extrabold text-[#16241c] mb-1">{q}</span>
              {k === "recommend" ? (
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: 11 }, (_, n) => String(n)).map((n) => (
                    <button key={n} type="button" onClick={() => setAnswers({ ...answers, recommend: n })}
                      className={clsx("w-9 h-9 rounded-lg text-sm font-extrabold border-2", answers.recommend === n ? "bg-[#2E6FE0] text-white border-[#2E6FE0]" : "bg-white text-[#16241c] border-[#e5ece3]")}>{n}</button>
                  ))}
                </div>
              ) : LONG.has(k) ? (
                <textarea rows={3} className={input} value={answers[k] ?? ""} onChange={(e) => setAnswers({ ...answers, [k]: e.target.value })} />
              ) : (
                <input className={input} value={answers[k] ?? ""} onChange={(e) => setAnswers({ ...answers, [k]: e.target.value })} />
              )}
            </label>
          ))}
          <button disabled={busy !== ""} onClick={() => send("form")} className="rounded-xl bg-[#2E6FE0] text-white font-extrabold px-5 py-3 disabled:opacity-50">
            {busy === "form" ? "Sending…" : st?.feedbackAt ? "Send more feedback" : "Send feedback"}
          </button>
          {msg.form && <p className="mt-3 text-sm font-bold text-[#1F6E3D]">{msg.form}</p>}
        </section>

        <section className={card}>
          <h2 className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-1">Leave a review</h2>
          <p className="text-xs font-semibold text-[#5d6f63] mb-3">Please be honest. The free month is yours whatever you say.</p>
          <div className="flex gap-1 mb-3" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)}
                className={clsx("text-3xl leading-none", n <= rating ? "text-[#E0A500]" : "text-[#d5ddd3]")}>★</button>
            ))}
          </div>
          <textarea rows={4} className={input} placeholder="What would you tell another family or coach about Soccer IQ Lab?" value={text} onChange={(e) => setText(e.target.value)} />
          <label className="flex items-start gap-2 mt-3 text-sm font-bold text-[#16241c]">
            <input type="checkbox" className="mt-1" checked={share} onChange={(e) => setShare(e.target.checked)} />
            You can show this review on the Soccer IQ Lab website
          </label>
          {share && (
            <div className="mt-3 pl-6 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input className={input} placeholder="First name" value={first} onChange={(e) => setFirst(e.target.value)} />
                <select className={input} value={relation} onChange={(e) => setRelation(e.target.value)}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select>
                <select className={input} value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)}>
                  <option value="">Age group</option>{AGE_GROUPS.map((a) => <option key={a}>{a}</option>)}
                </select>
              </div>
              <p className="text-xs font-semibold text-[#5d6f63]">We only ever show a first name, never a photo or surname.</p>
              <label className="flex items-start gap-2 text-sm font-bold text-[#16241c]">
                <input type="checkbox" className="mt-1" checked={adultOk} onChange={(e) => setAdultOk(e.target.checked)} />
                I&apos;m 18 or over, or I&apos;m the player&apos;s parent or guardian and I agree to this being shared
              </label>
            </div>
          )}
          <button disabled={busy !== "" || !rating} onClick={() => send("review")} className="mt-4 rounded-xl bg-[#E0A500] text-white font-extrabold px-5 py-3 disabled:opacity-50">
            {busy === "review" ? "Sending…" : "Send review"}
          </button>
          {msg.review && <p className="mt-3 text-sm font-bold text-[#1F6E3D]">{msg.review}</p>}
        </section>

        <p className="text-center text-sm font-semibold text-[#5d6f63] mb-8">
          Something not working, or just want to talk? Email <a className="text-[#2E6FE0] font-extrabold" href="mailto:marcus@thesocceriqlab.com">Marcus</a> — we reply within 24 hours.
        </p>
      </div>
    </main>
  );
}
