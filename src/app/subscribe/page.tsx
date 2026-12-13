"use client";
// Subscribe / billing page: trial status, the player plan, the coach team plan,
// and "Manage billing" (Stripe portal: cancel, change card, invoices).
import { BackButton } from "@/components/ui/BackButton";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import { useCourseSettings } from "@/lib/courseSettings";
import { freeLessonId } from "@/lib/freeLesson";
import { LESSONS } from "@/data/lessons";

interface Status {
  access: { status: "staff" | "comped" | "paid" | "trial" | "expired" | "unknown"; via?: "self" | "team"; trial_ends_at?: string };
  configured: boolean;
  priceLabel: string;
  annualPriceLabel: string | null;
  role: string;
  subscription: { kind: string; status: string; quantity: number; current_period_end: string | null; cancel_at_period_end: boolean; billing_interval: string | null } | null;
  hasCustomer: boolean;
  teamSeats: number | null;
}

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "");
const daysLeft = (iso?: string) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000)) : 0);

function Subscribe() {
  const q = useSearchParams();
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [yearly, setYearly] = useState(true); // annual is the better deal — show it first
  const [promo, setPromo] = useState<{ code: string; label: string } | null>(null); // discount code to apply at checkout

  const load = useCallback(async () => {
    const r = await fetch("/api/billing");
    if (!r.ok) { setErr("Couldn't load your plan. Please refresh."); return; }
    setSt(await r.json());
  }, []);
  useEffect(() => { void load(); }, [load]);

  // After Stripe Checkout the webhook can take a few seconds — poll briefly.
  useEffect(() => {
    if (q.get("success") !== "1") return;
    let n = 0;
    const t = setInterval(() => { n++; void load(); if (n > 10) clearInterval(t); }, 2000);
    return () => clearInterval(t);
  }, [q, load]);

  const go = async (body: Record<string, string>, key: string) => {
    setBusy(key); setErr(null);
    try {
      const withPromo = body.action === "checkout" && promo ? { ...body, promoCode: promo.code } : body;
      const r = await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(withPromo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error ?? "Something went wrong");
      window.location.href = j.url;
    } catch (e) { setErr((e as Error).message); setBusy(null); }
  };

  const a = st?.access;
  const isCoach = st?.role === "coach" || st?.role === "master";
  const sub = st?.subscription;
  const annual = !!st?.annualPriceLabel && yearly;
  const interval = annual ? "year" : "month";
  const showPlans = (st?.role === "player" && a?.status !== "paid" && a?.status !== "comped") || (isCoach && sub?.kind !== "team");

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-xl">
        <BackButton href="/" label="Home" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-2 mb-1">
          {a?.status === "expired" ? "Your free trial has ended" : "Your plan"}
        </h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-5">
          {a?.status === "expired"
            ? "Subscribe to keep training — lessons, live games, rondos and progress tracking."
            : "Soccer IQ Lab: lessons, live games, rondos and progress tracking."}
        </p>

        {q.get("success") === "1" && a?.status !== "paid" && (
          <Note tone="good">Payment received — activating your subscription… this takes a few seconds.</Note>
        )}
        {q.get("success") === "1" && a?.status === "paid" && <Note tone="good">🎉 You&apos;re subscribed. Enjoy!</Note>}
        {q.get("canceled") === "1" && <Note>Checkout canceled — you haven&apos;t been charged.</Note>}
        {err && <Note tone="warn">{err}</Note>}

        {!st ? (
          <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>
        ) : (
          <>
            {a?.status === "expired" && <ExpiredExtras />}
            {/* Current status */}
            <div className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 mb-4">
              <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase">Status</p>
              {a?.status === "trial" && (
                <p className="font-[Fredoka] font-semibold text-xl text-[#16241c]">
                  Free trial · {daysLeft(a.trial_ends_at)} day{daysLeft(a.trial_ends_at) === 1 ? "" : "s"} left
                  <span className="block text-sm font-bold text-[#5d6f63] font-sans">Full access until {fmtDate(a.trial_ends_at)}. No card needed.</span>
                </p>
              )}
              {a?.status === "expired" && (
                <p className="font-[Fredoka] font-semibold text-xl text-[#E0463B]">Trial ended {fmtDate(a.trial_ends_at)}</p>
              )}
              {a?.status === "paid" && a.via === "team" && (
                <p className="font-[Fredoka] font-semibold text-xl text-[#1F6E3D]">Covered by your coach&apos;s team plan ✓</p>
              )}
              {a?.status === "paid" && a.via !== "team" && (
                <p className="font-[Fredoka] font-semibold text-xl text-[#1F6E3D]">
                  Subscribed ✓
                  {sub && (
                    <span className="block text-sm font-bold text-[#5d6f63] font-sans">
                      {sub.billing_interval === "year" ? "Annual plan · " : sub.billing_interval === "month" ? "Monthly plan · " : ""}
                      {sub.status === "trialing" ? `First charge ${fmtDate(sub.current_period_end)}`
                        : sub.cancel_at_period_end ? `Ends ${fmtDate(sub.current_period_end)} (canceled)`
                        : sub.status === "past_due" ? "Payment failed — please update your card"
                        : `Renews ${fmtDate(sub.current_period_end)}`}
                    </span>
                  )}
                </p>
              )}
              {a?.status === "staff" && (
                <p className="font-[Fredoka] font-semibold text-xl text-[#1F6E3D]">
                  Coach access — free ✓
                  {sub?.kind === "team" && (
                    <span className="block text-sm font-bold text-[#5d6f63] font-sans">
                      Team plan: {sub.quantity} player{sub.quantity === 1 ? "" : "s"} · {sub.cancel_at_period_end ? `ends ${fmtDate(sub.current_period_end)}` : `renews ${fmtDate(sub.current_period_end)}`}
                    </span>
                  )}
                </p>
              )}
              {a?.status === "comped" && <p className="font-[Fredoka] font-semibold text-xl text-[#1F6E3D]">Free access ✓</p>}
              {a?.status === "unknown" && <p className="font-[Fredoka] font-semibold text-xl text-[#16241c]">Full access</p>}
            </div>

            {!st.configured && (a?.status === "trial" || a?.status === "expired" || isCoach) && (
              <Note>Subscriptions are opening very soon. {a?.status === "expired" ? "If your coach covers your team, join their team on Team & Training to keep playing." : ""}</Note>
            )}

            {promo && showPlans && (
              <div className="mb-3 rounded-xl border-2 border-[#2B8A4E55] bg-[#2B8A4E14] px-3 py-2 text-[13px] font-bold text-[#1e5e36] flex items-center gap-2">
                <span className="flex-1">🎟️ {promo.code}: {promo.label}. It&apos;s taken off at checkout.</span>
                <button onClick={() => setPromo(null)} className="shrink-0 text-[12px] font-extrabold underline cursor-pointer">Remove</button>
              </div>
            )}

            {/* Monthly / Annual toggle */}
            {showPlans && st.annualPriceLabel && (
              <div className="flex items-center justify-center gap-1 mb-3 rounded-xl bg-white border-2 border-[rgba(20,60,35,.1)] p-1">
                {([[false, "Monthly"], [true, "Annual · 2 months free"]] as const).map(([y, l]) => (
                  <button key={l} onClick={() => setYearly(y)} className={clsx("flex-1 rounded-lg py-2 text-[13px] font-extrabold cursor-pointer",
                    yearly === y ? "bg-[#16241c] text-white" : "text-[#5d6f63]")}>{l}</button>
                ))}
              </div>
            )}

            {/* Player plan */}
            {st.role === "player" && a?.status !== "paid" && a?.status !== "comped" && (
              <Plan
                title="Player"
                price={annual ? st.annualPriceLabel! : st.priceLabel}
                per={annual ? "/ year" : "/ month"}
                badge={annual ? "Save $15.89 vs monthly" : undefined}
                points={["Every lesson, live game and rondo", "Progress tracking & skill ratings", "Cancel anytime in one tap"]}
                foot={a?.status === "trial" ? `Subscribe now and you won't be charged until your trial ends on ${fmtDate(a.trial_ends_at)}.` : undefined}
                cta={busy === "player" ? "Opening checkout…" : "Subscribe"}
                disabled={!st.configured || busy !== null}
                onClick={() => go({ action: "checkout", plan: "player", interval }, "player")}
              />
            )}

            {/* Team plan (coaches) */}
            {isCoach && sub?.kind !== "team" && (
              <Plan
                title="Team plan"
                price={annual ? st.annualPriceLabel! : st.priceLabel}
                per={annual ? "per player / year" : "per player / month"}
                badge={annual ? "2 months free per player" : undefined}
                points={[
                  `Covers every player on your teams (${st.teamSeats ?? 1} right now)`,
                  "Price adjusts automatically as players join or leave",
                  "Players join with your team code on Team & Training",
                ]}
                foot={`About $${((st.teamSeats ?? 1) * (annual ? 79.99 : 7.99)).toFixed(2)}/${annual ? "year" : "month"} today.`}
                cta={busy === "team" ? "Opening checkout…" : "Start team plan"}
                disabled={!st.configured || busy !== null}
                onClick={() => go({ action: "checkout", plan: "team", interval }, "team")}
              />
            )}

            {((st.role === "player" && a?.status !== "paid" && a?.status !== "comped") || (isCoach && sub?.kind !== "team")) && (
              <p className="text-[11.5px] font-semibold text-[#5d6f63] mt-3 leading-snug">
                Plans renew automatically every month or year at the price shown, plus any sales tax, until you cancel.
                Cancel anytime from Manage billing and you keep access until the end of the period you&apos;ve paid for.
                By subscribing you agree to our <a href="https://thesocceriqlab.com/terms" target="_blank" rel="noopener" className="font-extrabold underline">Terms</a>.
              </p>
            )}

            {st.role === "player" && a?.status !== "paid" && (
              <p className="text-[12.5px] font-semibold text-[#5d6f63] mt-3">
                Is your coach paying for your team? <Link href="/team" className="font-extrabold text-[#2E6FE0] underline">Join their team</Link> with the code they gave you.
              </p>
            )}

            {(a?.status === "trial" || a?.status === "expired" || (a?.status === "paid" && a.via === "team") || showPlans || st.role === "master") && (
              <CodeBox startOpen={q.get("code") === "1"} onRedeemed={() => void load()} onDiscount={(code, label) => setPromo({ code, label })} />
            )}

            {st.hasCustomer && st.configured && (
              <button onClick={() => go({ action: "portal" }, "portal")} disabled={busy !== null}
                className="mt-4 w-full rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] text-[#1F6E3D] font-extrabold text-sm py-2.5 cursor-pointer disabled:opacity-40">
                {busy === "portal" ? "Opening…" : "Manage billing — cancel, change card, receipts"}
              </button>
            )}

            {(a?.status === "paid" || a?.status === "trial" || a?.status === "staff" || a?.status === "comped") && (
              <Link href="/" className="btn-primary block text-center mt-4">Go train →</Link>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Plan({ title, price, per, badge, points, foot, cta, disabled, onClick }: {
  title: string; price: string; per: string; badge?: string; points: string[]; foot?: string; cta: string; disabled: boolean; onClick: () => void;
}) {
  return (
    <div className="rounded-2xl bg-white border-2 border-[#2E6FE0] shadow-sm p-5 mb-3">
      <p className="font-[Fredoka] font-semibold text-lg text-[#16241c] flex items-center justify-between gap-2">
        {title}
        {badge && <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#FFC531] text-[#16241c] font-sans">{badge}</span>}
      </p>
      <p className="mt-1"><span className="font-[Fredoka] font-bold text-4xl text-[#2E6FE0]">{price}</span> <span className="text-sm font-bold text-[#5d6f63]">{per}</span></p>
      <ul className="mt-3 flex flex-col gap-1 text-[13.5px] font-semibold text-[#33433a]">
        {points.map((p) => <li key={p}>✓ {p}</li>)}
      </ul>
      {foot && <p className="text-[12px] font-bold text-[#5d6f63] mt-3">{foot}</p>}
      <button onClick={onClick} disabled={disabled} className="btn-primary w-full mt-4 disabled:opacity-40 disabled:cursor-not-allowed">{cta}</button>
    </div>
  );
}

// "Have a code?" — redeems an in-app promo code (e.g. free lifetime access).
// Discount codes for paid plans are typed on the Stripe checkout page instead.
function CodeBox({ startOpen = false, onRedeemed, onDiscount }: { startOpen?: boolean; onRedeemed: () => void; onDiscount: (code: string, label: string) => void }) {
  const [open, setOpen] = useState(startOpen);
  const boxRef = useRef<HTMLDivElement>(null);
  // Arriving from "Have a code?" on the Account page: bring the box into view.
  useEffect(() => { if (startOpen) boxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [startOpen]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const redeem = async () => {
    if (!code.trim()) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/billing/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Couldn't redeem that code.");
      setMsg({ ok: true, text: j.message ?? "Code applied." }); setCode("");
      if (j.kind === "discount") onDiscount(j.code, j.label); else onRedeemed();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  };
  return (
    <div ref={boxRef} className="mt-4 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4">
      {!open ? (
        <button onClick={() => setOpen(true)} className="w-full text-left text-[13.5px] font-extrabold text-[#2E6FE0] cursor-pointer">🎟️ Have a code? Redeem it here</button>
      ) : (
        <>
          <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-2">Redeem a code</p>
          <form onSubmit={(e) => { e.preventDefault(); void redeem(); }} className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter your code" autoCapitalize="characters" autoComplete="off" spellCheck={false}
              className="flex-1 min-w-0 rounded-xl border-2 border-[rgba(20,60,35,.15)] px-3 py-2 text-[15px] font-bold tracking-wide text-[#16241c] outline-none focus:border-[#2E6FE0]" />
            <button type="submit" disabled={busy || !code.trim()} className="shrink-0 rounded-xl bg-[#2E6FE0] text-white font-extrabold text-sm px-4 cursor-pointer disabled:opacity-40">{busy ? "…" : "Redeem"}</button>
          </form>
          {msg && <p className={clsx("mt-2 text-[13px] font-bold", msg.ok ? "text-[#1e5e36]" : "text-[#b3261e]")}>{msg.text}</p>}
          <p className="mt-2 text-[11.5px] font-semibold text-[#5d6f63]">Works for free-access codes and discount codes. A discount is taken off when you subscribe.</p>
        </>
      )}
    </div>
  );
}

function Note({ children, tone }: { children: React.ReactNode; tone?: "good" | "warn" }) {
  return (
    <p className={clsx("mb-4 rounded-xl border px-3 py-2 text-[13px] font-bold",
      tone === "good" ? "bg-[#2B8A4E14] border-[#2B8A4E55] text-[#1e5e36]" : tone === "warn" ? "bg-[#fff3e0] border-[#f0b657] text-[#8a5a00]" : "bg-white border-[rgba(20,60,35,.15)] text-[#33433a]")}>
      {children}
    </p>
  );
}

export default function SubscribePage() {
  return (
    <Suspense fallback={<main className="flex-1 p-4" />}>
      <Subscribe />
    </Suspense>
  );
}

// Shown when the trial has ended: the free lesson of the week (the newest
// released lesson stays open to them) and the founding-member offer.
function ExpiredExtras() {
  const settings = useCourseSettings();
  const id = freeLessonId(settings);
  const lesson = id ? LESSONS[id] : null;
  return (
    <div className="flex flex-col gap-3 mb-4">
      {id && lesson && (
        <div className="rounded-2xl bg-[#eaf6ee] border-2 border-[#2B8A4E] p-4">
          <p className="text-[11px] font-extrabold tracking-wide text-[#1F6E3D] uppercase">🎁 Free lesson of the week</p>
          <p className="font-[Fredoka] font-semibold text-xl text-[#16241c]">{lesson.title}</p>
          <p className="text-sm font-semibold text-[#33433a] mb-3">Our newest lesson is open to you, trial or not. Give it a go.</p>
          <Link href={`/learn/${id}`} className="inline-block rounded-xl bg-[#2B8A4E] text-white font-bold px-4 py-2 text-sm">Play it free →</Link>
        </div>
      )}
      <div className="rounded-2xl bg-[#fff8e6] border-2 border-[#f0b657] p-4">
        <p className="text-[11px] font-extrabold tracking-wide text-[#8a5a00] uppercase">⭐ Founding-member price</p>
        <p className="font-[Fredoka] font-semibold text-xl text-[#16241c]">$49.99 a year <span className="text-base text-[#5d6f63] line-through">$79.99</span></p>
        <p className="text-sm font-semibold text-[#33433a] mb-3">Fill in our 2-minute feedback form and we&apos;ll email you a code for the founding-member price, for as long as you stay subscribed.</p>
        <Link href="/feedback" className="inline-block rounded-xl bg-[#B07E00] text-white font-bold px-4 py-2 text-sm">Get my code →</Link>
      </div>
    </div>
  );
}
