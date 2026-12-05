"use client";
// "Talk to a person": a short message form that goes straight to Marcus
// (/api/support/contact), with live support hours and online/offline status.
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { supportOpen, nextOpenLabel, SUPPORT_HOURS_LABEL, SUPPORT_DAYS_LABEL } from "@/lib/supportHours";
import { Thread, STATUS_STYLE, when, ImagePicker, type Ticket } from "@/components/support/Thread";

import { readSaved, writeSaved, isUnread, markSeen, type SavedThread as Saved } from "@/lib/supportUnread";

export function MyConversations({ refreshKey, openFirst, openUnread }: { refreshKey?: number; openFirst?: boolean; openUnread?: boolean }) {
  const [items, setItems] = useState<{ s: Saved; t: Ticket }[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    const saved = readSaved();
    Promise.all(saved.map(async (s) => {
      const r = await fetch(`/api/support/thread?id=${encodeURIComponent(s.id)}&token=${encodeURIComponent(s.token)}`).catch(() => null);
      if (!r?.ok) return null;
      const j = await r.json().catch(() => null);
      return j?.ticket ? { s, t: j.ticket as Ticket } : null;
    })).then((xs) => {
      const ok = xs.filter(Boolean) as { s: Saved; t: Ticket }[];
      ok.sort((a, b) => b.t.updatedAt.localeCompare(a.t.updatedAt));
      setItems(ok);
      const firstUnread = openUnread ? ok.find((x) => isUnread(x.t)) : undefined;
      const pick = firstUnread ?? (openFirst ? ok[0] : undefined);
      if (pick) { setOpenId(pick.t.id); markSeen(pick.t); }
      if (ok.length !== saved.length) writeSaved(ok.map((x) => x.s)); // forget ones that no longer exist
    });
  }, [refreshKey, openFirst, openUnread]);
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-1 mb-2">
      <p className="text-[12px] font-extrabold tracking-wide uppercase text-[#5d6f63]">Your messages</p>
      {items.map(({ s, t }) => {
        const isOpen = openId === t.id;
        const fresh = !isOpen && isUnread(t);
        const [label, cls] = fresh ? ["New reply", "bg-[#E0463B] text-white"] : t.status === "open" ? ["Waiting for Marcus", STATUS_STYLE.open[1]] : t.status === "answered" ? ["Marcus replied", STATUS_STYLE.answered[1]] : STATUS_STYLE.closed;
        return (
          <div key={t.id} className="rounded-xl border border-[rgba(20,60,35,.12)] bg-white">
            <button onClick={() => { setOpenId(isOpen ? null : t.id); if (!isOpen) markSeen(t); }} className="w-full text-left px-3 py-2 cursor-pointer">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-extrabold text-[#16241c] truncate">{t.subject}</span>
                <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold", cls)}>{label}</span>
              </div>
              <div className="text-[11px] font-bold text-[#7b8a80]">{when(t.updatedAt)}</div>
            </button>
            {isOpen && (
              <div className="px-3 pb-3">
                <Thread ticket={t} viewer="customer" placeholder="Add a message for Marcus…"
                  onReply={async (text, images) => {
                    const r = await fetch("/api/support/thread", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: s.id, token: s.token, text, images }) });
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok) return j.error ?? "Couldn't send";
                    setItems((xs) => xs.map((x) => (x.t.id === t.id ? { s, t: j.ticket } : x)));
                    return null;
                  }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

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
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<null | { open: boolean; nextOpen: string }>(null);
  const [refresh, setRefresh] = useState(0);
  const [writing, setWriting] = useState(true);
  useEffect(() => { if (readSaved().length) setWriting(false); }, []);
  const input = "w-full rounded-xl border-2 border-[rgba(20,60,35,.12)] px-3 py-2 text-[14px] font-semibold";

  async function send() {
    setBusy(true); setErr("");
    const r = await fetch("/api/support/contact", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message, images, page: page ?? (typeof window !== "undefined" ? window.location.pathname : "") }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) return setErr(j.error ?? "Something went wrong. Please try again.");
    if (j.id && j.token) writeSaved([...readSaved().filter((x) => x.id !== j.id), { id: j.id, token: j.token }]);
    setDone({ open: j.open, nextOpen: j.nextOpen });
    setMessage(""); setImages([]); setRefresh((n) => n + 1); setWriting(false);
  }

  return (
    <div className={clsx("flex flex-col gap-2", compact && "text-[13px]")}>
      <SupportStatus />
      {done && (
        <div className="rounded-xl bg-[#eafaef] border border-[#2B8A4E55] p-3 text-[13.5px] font-semibold text-[#16241c]">
          <b>Thanks, your message is with Marcus.</b>{" "}
          {done.open ? "He's online now, so you should hear back shortly." : `He's offline right now and will reply ${done.nextOpen}.`}{" "}
          His reply will come to your email and show up here.
        </div>
      )}
      <MyConversations refreshKey={refresh} openFirst={!!done} openUnread={compact} />
      {!writing ? (
        <div className="flex items-center gap-3">
          <button onClick={() => { setWriting(true); setDone(null); }} className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer">New message</button>
          {onDone && <button onClick={onDone} className="text-[12.5px] font-extrabold text-[#5d6f63] underline cursor-pointer">Back to the assistant</button>}
        </div>
      ) : (<>
      <div className="grid grid-cols-2 gap-2">
        <input className={input} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
        <input className={input} placeholder="Your email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Your email" />
      </div>
      <textarea className={input} rows={compact ? 3 : 4} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value.slice(0, 3000))} aria-label="Your message" />
      {err && <p className="text-[12.5px] font-bold text-[#C0392B]">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy || (message.trim().length < 5 && !images.length)} onClick={send} className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer disabled:opacity-40">
          {busy ? "Sending…" : "Send to Marcus"}
        </button>
        <ImagePicker images={images} setImages={setImages} onError={setErr} />
        {onDone && <button onClick={onDone} className="text-[12.5px] font-extrabold text-[#5d6f63] underline cursor-pointer">Back to the assistant</button>}
      </div>
      <p className="text-[11px] font-semibold text-[#7b8a80]">If you're signed in, we reply to your account email.</p>
      </>)}
    </div>
  );
}
