"use client";
// Account & settings: profile (name, email), password, plan, teams, sign out,
// and delete account.
import { BackButton } from "@/components/ui/BackButton";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import { useAuth } from "@/lib/auth/AuthProvider";
import { MySupport, SupportInboxLink } from "@/components/support/MySupport";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { ROLE_LABEL } from "@/lib/auth/roles";

type Access = { status: string; via?: string; trial_ends_at?: string };
type Sub = { kind: string; status: string; quantity: number; current_period_end: string | null; cancel_at_period_end: boolean; billing_interval: string | null } | null;

const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "");

function Account() {
  const { user, role, displayName, refresh, signOut } = useAuth();
  const router = useRouter();
  const q = useSearchParams();
  const sb = getSupabaseBrowser();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ key: string; text: string; tone: "good" | "bad" } | null>(null);
  const [plan, setPlan] = useState<{ access: Access; subscription: Sub; hasCustomer: boolean; configured: boolean } | null>(null);
  const [news, setNews] = useState<{ configured: boolean; subscribed: boolean } | null>(null);
  const [delOpen, setDelOpen] = useState(false);
  const [delText, setDelText] = useState("");

  useEffect(() => { setName(displayName ?? ""); }, [displayName]);
  useEffect(() => { setEmail(user?.email ?? ""); }, [user?.email]);
  useEffect(() => {
    fetch("/api/billing", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setPlan(d)).catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/newsletter", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setNews(d)).catch(() => {});
  }, []);
  const toggleNews = async () => {
    if (!news) return;
    setBusy("news");
    const want = !news.subscribed;
    const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set", subscribed: want }) });
    setBusy(null);
    if (!r.ok) return say("news", (await r.json().catch(() => ({}))).error ?? "Something went wrong.", "bad");
    setNews({ ...news, subscribed: want });
    say("news", want ? "You're on the newsletter." : "You're unsubscribed. You'll still get account emails like password resets and receipts.");
  };

  // Coming back from the "confirm your new email" link.
  useEffect(() => {
    const code = q.get("code");
    if (code) void sb.auth.exchangeCodeForSession(code).catch(() => {}).finally(() => refresh());
    if (q.get("email") === "confirmed") setMsg({ key: "email", text: "Email change confirmed.", tone: "good" });
  }, [q, sb, refresh]);

  const say = (key: string, text: string, tone: "good" | "bad" = "good") => setMsg({ key, text, tone });

  const saveName = async () => {
    if (!user) return;
    setBusy("name");
    const { error } = await sb.from("profiles").update({ display_name: name.trim().slice(0, 60) || null }).eq("id", user.id);
    setBusy(null);
    if (error) return say("name", error.message, "bad");
    await refresh();
    say("name", "Name saved.");
  };

  const saveEmail = async () => {
    const next = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) return say("email", "Enter a valid email address.", "bad");
    setBusy("email");
    const { error } = await sb.auth.updateUser({ email: next }, { emailRedirectTo: `${window.location.origin}/account?email=confirmed` });
    setBusy(null);
    if (error) return say("email", /already/i.test(error.message) ? "That email already has an account." : error.message, "bad");
    say("email", `Almost done — we sent a confirmation link to ${next}. Your email changes once you click it (if asked, confirm from your current inbox too).`);
  };

  const savePassword = async () => {
    if (pw.length < 8) return say("pw", "Use at least 8 characters.", "bad");
    if (pw !== pw2) return say("pw", "The two passwords don't match.", "bad");
    setBusy("pw");
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(null);
    if (error) return say("pw", /different from the old/i.test(error.message) ? "That's your current password — choose a new one." : error.message, "bad");
    setPw(""); setPw2("");
    say("pw", "Password changed.");
  };

  const openPortal = async () => {
    setBusy("portal");
    const r = await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "portal" }) });
    const j = await r.json().catch(() => ({}));
    if (j.url) { window.location.href = j.url; return; }
    setBusy(null);
    say("plan", j.error ?? "Couldn't open billing.", "bad");
  };

  const deleteAccount = async () => {
    setBusy("del");
    const r = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: delText }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(null); return say("del", j.error ?? "Couldn't delete your account.", "bad"); }
    await signOut().catch(() => {});
    router.replace("/login");
  };

  const a = plan?.access;
  const sub = plan?.subscription;
  const isStaff = role === "coach" || role === "master";
  const daysLeft = a?.trial_ends_at ? Math.max(0, Math.ceil((new Date(a.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
  const planLine =
    a?.status === "trial" ? `Free trial — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left (until ${fmtDate(a.trial_ends_at)})`
    : a?.status === "expired" ? "Free trial ended"
    : a?.status === "paid" && a.via === "team" ? "Covered by your coach's team plan"
    : a?.status === "paid" ? `${sub?.billing_interval === "year" ? "Annual" : "Monthly"} plan — ${sub?.cancel_at_period_end ? `ends ${fmtDate(sub?.current_period_end)}` : sub?.status === "trialing" ? `first charge ${fmtDate(sub?.current_period_end)}` : `renews ${fmtDate(sub?.current_period_end)}`}`
    : a?.status === "comped" ? "Free access"
    : a?.status === "staff" ? (sub?.kind === "team" ? `Coach — team plan for ${sub.quantity} player${sub.quantity === 1 ? "" : "s"}` : "Coach access (free)")
    : "Loading…";

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-xl">
        <BackButton href="/" label="Home" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-2 mb-1">Account</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-5">
          Signed in as {user?.email}
          {role && <span className="ml-2 rounded-full bg-[#16241c] text-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide align-middle">{ROLE_LABEL[role]}</span>}
        </p>

        {role === "master" && <SupportInboxLink />}
        <MySupport />

        {/* Plan */}
        <Card title="Plan">
          <p className="text-[15px] font-bold text-[#16241c]">{planLine}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {(a?.status === "trial" || a?.status === "expired" || (isStaff && sub?.kind !== "team")) && (
              <Link href="/subscribe" className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2">
                {isStaff ? "Start a team plan" : a?.status === "expired" ? "Subscribe to keep training" : "Subscribe — $7.99/mo or $79.99/yr"}
              </Link>
            )}
            {plan?.hasCustomer && plan.configured && (
              <button onClick={openPortal} disabled={busy !== null} className="rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] text-[#1F6E3D] text-sm font-extrabold px-4 py-2 cursor-pointer disabled:opacity-40">
                {busy === "portal" ? "Opening…" : "Manage billing"}
              </button>
            )}
            <Link href="/subscribe" className="rounded-xl px-2 py-2 text-sm font-extrabold text-[#2E6FE0] hover:underline">Plan details →</Link>
            {(a?.status === "trial" || a?.status === "expired" || (a?.status === "paid" && a.via === "team")) && (
              <Link href="/subscribe?code=1" className="rounded-xl px-2 py-2 text-sm font-extrabold text-[#2E6FE0] hover:underline">🎟️ Have a code?</Link>
            )}
          </div>
          {plan?.hasCustomer && <p className="text-[12px] font-semibold text-[#5d6f63] mt-2">Manage billing: cancel, switch monthly ↔ annual, update your card, download receipts.</p>}
          <Msg m={msg} k="plan" />
        </Card>

        {/* Profile */}
        <Card title="Profile">
          <Label>Name</Label>
          <div className="flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Your name" className={INPUT} />
            <button onClick={saveName} disabled={busy !== null || name.trim() === (displayName ?? "")} className={BTN}>{busy === "name" ? "Saving…" : "Save"}</button>
          </div>
          <Msg m={msg} k="name" />
          <Label className="mt-4">Email</Label>
          <div className="flex gap-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoCapitalize="none" autoComplete="email" className={INPUT} />
            <button onClick={saveEmail} disabled={busy !== null || email.trim().toLowerCase() === (user?.email ?? "")} className={BTN}>{busy === "email" ? "Sending…" : "Change"}</button>
          </div>
          <Msg m={msg} k="email" />
        </Card>

        {/* Password */}
        <Card title="Password">
          <div className="flex flex-col gap-2">
            <input value={pw} onChange={(e) => setPw(e.target.value)} type={showPw ? "text" : "password"} autoComplete="new-password" placeholder="New password (8+ characters)" className={INPUT} />
            <input value={pw2} onChange={(e) => setPw2(e.target.value)} type={showPw ? "text" : "password"} autoComplete="new-password" placeholder="Type it again" className={INPUT} />
          </div>
          <div className="flex items-center justify-between mt-2">
            <button onClick={() => setShowPw((v) => !v)} className="text-[12px] font-extrabold text-[#5d6f63] cursor-pointer">{showPw ? "Hide" : "Show"} passwords</button>
            <button onClick={savePassword} disabled={busy !== null || !pw} className={BTN}>{busy === "pw" ? "Saving…" : "Change password"}</button>
          </div>
          <Msg m={msg} k="pw" />
        </Card>

        {/* Teams */}
        {news?.configured && (
          <Card title="Newsletter">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-[#33433a]">Soccer IQ tips, new lessons and app updates.</p>
              <button onClick={toggleNews} disabled={busy === "news"} role="switch" aria-checked={news.subscribed}
                aria-label="Newsletter"
                className={clsx("shrink-0 relative w-12 h-7 rounded-full transition-colors cursor-pointer disabled:opacity-50", news.subscribed ? "bg-[#2B8A4E]" : "bg-[#c9d3cc]")}>
                <span className={clsx("absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform", news.subscribed && "translate-x-5")} />
              </button>
            </div>
            <Msg m={msg} k="news" />
          </Card>
        )}

        <Card title="Team">
          <p className="text-[14px] font-semibold text-[#33433a]">{isStaff ? "Create teams, share join codes and schedule training." : "Join your coach's team with their code to see training and get covered by a team plan."}</p>
          <Link href="/team" className="inline-block mt-2 text-sm font-extrabold text-[#2E6FE0] hover:underline">Team &amp; Training →</Link>
        </Card>

        {/* Sign out / delete */}
        <Card title="Sign out & delete">
          <button onClick={async () => { await signOut(); router.replace("/login"); }} className="rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] text-[#16241c] text-sm font-extrabold px-4 py-2 cursor-pointer">Sign out</button>
          {!isStaff && (
            <div className="mt-4 pt-4 border-t border-[rgba(20,60,35,.08)]">
              {!delOpen ? (
                <button onClick={() => setDelOpen(true)} className="text-[13px] font-extrabold text-[#E0463B] cursor-pointer">Delete my account…</button>
              ) : (
                <div className="rounded-xl bg-[#fdf0ef] border border-[#f3c3bf] p-3">
                  <p className="text-[13px] font-bold text-[#8E1F18]">
                    This permanently deletes your account, progress and any lessons you made. {sub ? "Your subscription is canceled right away and you won't be charged again. " : ""}It can&apos;t be undone.
                  </p>
                  <p className="text-[12px] font-bold text-[#8E1F18] mt-2">Type DELETE to confirm:</p>
                  <div className="flex gap-2 mt-1">
                    <input value={delText} onChange={(e) => setDelText(e.target.value)} className={INPUT} autoCapitalize="characters" />
                    <button onClick={deleteAccount} disabled={delText !== "DELETE" || busy !== null}
                      className="shrink-0 rounded-lg bg-[#E0463B] text-white text-[13px] font-extrabold px-3 cursor-pointer disabled:opacity-40">{busy === "del" ? "Deleting…" : "Delete"}</button>
                  </div>
                  <button onClick={() => { setDelOpen(false); setDelText(""); }} className="text-[12px] font-extrabold text-[#5d6f63] mt-2 cursor-pointer">Cancel</button>
                </div>
              )}
              <Msg m={msg} k="del" />
            </div>
          )}
          {isStaff && <p className="text-[12px] font-semibold text-[#5d6f63] mt-3">Coach and admin accounts are removed from Manage Users.</p>}
        </Card>
      </div>
    </main>
  );
}

const INPUT = "w-full rounded-lg border-2 border-[rgba(20,60,35,.12)] bg-white px-3 py-2 text-sm font-bold text-[#16241c]";
const BTN = "shrink-0 rounded-lg bg-[#2B8A4E] text-white text-[13px] font-extrabold px-3 py-2 cursor-pointer disabled:opacity-40";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 mb-3">
      <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2">{title}</h2>
      {children}
    </section>
  );
}
function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={clsx("text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-1", className)}>{children}</p>;
}
function Msg({ m, k }: { m: { key: string; text: string; tone: "good" | "bad" } | null; k: string }) {
  if (!m || m.key !== k) return null;
  return <p className={clsx("mt-2 text-[12.5px] font-bold", m.tone === "good" ? "text-[#1F6E3D]" : "text-[#C0392B]")}>{m.text}</p>;
}

export default function AccountPage() {
  return (
    <Suspense fallback={<main className="flex-1 p-4" />}>
      <Account />
    </Suspense>
  );
}
