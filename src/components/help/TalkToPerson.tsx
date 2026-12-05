"use client";
// "Talk to a person": a short message form that goes straight to Marcus
// (/api/support/contact), with live support hours and online/offline status.
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { supportOpen, nextOpenLabel, SUPPORT_HOURS_LABEL, SUPPORT_DAYS_LABEL } from "@/lib/supportHours";

export function SupportStatus({ className }: { className?: string }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [next, setNext] = useState("");
  useEffect(() => {
    const tick = () => { setOpen(supportOpen()); setNext(nextOpenLabel()); };
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);
  if (open === null) return null;
  return (
    <p className={clsx("text-[12.5px] font-bold", className)}>
      <span className={clsx("inline-block w-2 h-2 rounded-full mr-1.5 align-middle", open ? "bg-[#2B8A4E]" : "bg-[#b9c2bc]")} />
      {open ? "Marcus is online now" : `Offline · back ${next}`}
      <span className="block font-semibold text-[#5d6f63] mt-0.5">Support hours: {SUPPORT_HOURS_LABEL}, {SUPPORT_DAYS_LABEL}</span>
    </p>
  );
}

export function TalkToPerson({ page, onDone, compact }: { page?: string; onDone?: () => void; compact?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<null | { open: boolean; nextOpen: string }>(null);
  const input = "w-full rounded-xl border-2 border-[rgba(20,60,35,.12)] px-3 py-2 text-[14px] font-semibold";

  async function send() {
    setBusy(true); setErr("");
    const r = await fetch("/api/support/contact", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message, page: page ?? (typeof window !== "undefined" ? window.location.pathname : "") }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) return setErr(j.error ?? "Something went wrong. Please try again.");
    setDone({ open: j.open, nextOpen: j.nextOpen });
  }

  if (done) {
    return (
      <div className="rounded-xl bg-[#eafaef] border border-[#2B8A4E55] p-3 text-[13.5px] font-semibold text-[#16241c]">
        <b>Thanks, your message is with Marcus.</b>{" "}
        {done.open ? "He's online now, so you should hear back shortly." : `He's offline right now and will reply ${done.nextOpen}.`}{" "}
        We've emailed you a copy. His reply will come to your inbox, and if you're signed in you'll also find it under Account → Messages with support.
        {onDone && <button onClick={onDone} className="block mt-2 text-[#2E6FE0] font-extrabold underline cursor-pointer">Back</button>}
      </div>
    );
  }

  return (
    <div className={clsx("flex flex-col gap-2", compact && "text-[13px]")}>
      <SupportStatus />
      <div className="grid grid-cols-2 gap-2">
        <input className={input} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
        <input className={input} placeholder="Your email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Your email" />
      </div>
      <textarea className={input} rows={compact ? 3 : 4} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value.slice(0, 3000))} aria-label="Your message" />
      {err && <p className="text-[12.5px] font-bold text-[#C0392B]">{err}</p>}
      <div className="flex items-center gap-3">
        <button disabled={busy || message.trim().length < 5} onClick={send} className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer disabled:opacity-40">
          {busy ? "Sending…" : "Send to Marcus"}
        </button>
        {onDone && <button onClick={onDone} className="text-[12.5px] font-extrabold text-[#5d6f63] underline cursor-pointer">Back to the assistant</button>}
      </div>
      <p className="text-[11px] font-semibold text-[#7b8a80]">If you're signed in, we reply to your account email.</p>
    </div>
  );
}
