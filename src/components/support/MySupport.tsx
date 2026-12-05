"use client";
// Account page: the signed-in user's conversations with support, and (for the
// master account) a link to the support inbox with the number waiting.
import { useEffect, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Thread, STATUS_STYLE, when, type Ticket } from "./Thread";
import { isUnread, markSeen } from "@/lib/supportUnread";

export function SupportInboxLink() {
  const [waiting, setWaiting] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/admin/support").then((r) => r.json()).then((j) => j.tickets && setWaiting(j.tickets.filter((t: Ticket) => t.status === "open").length)).catch(() => {});
  }, []);
  return (
    <Link href="/admin/support" className="flex items-center justify-between rounded-2xl bg-[#16241c] text-white px-4 py-3 mb-3 shadow">
      <span className="font-extrabold text-[15px]">💬 Support inbox</span>
      <span className={clsx("rounded-full px-2.5 py-0.5 text-[12px] font-extrabold", waiting ? "bg-[#FFC531] text-[#16241c]" : "bg-white/15")}>
        {waiting === null ? "…" : waiting ? `${waiting} waiting` : "All answered"}
      </span>
    </Link>
  );
}

export function MySupport() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/support/mine").then((r) => r.json()).then((j) => {
      if (!j.tickets) return;
      setTickets(j.tickets);
      const pick = j.tickets.find((t: Ticket) => isUnread(t)) ?? (typeof window !== "undefined" && window.location.hash === "#support" ? j.tickets[0] : undefined);
      if (pick) { setOpenId(pick.id); markSeen(pick); }
    }).catch(() => {});
  }, []);
  if (!tickets || tickets.length === 0) return null;
  return (
    <section id="support" className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 mb-3">
      <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2">Messages with support</h2>
      {tickets.map((t) => {
        const isOpen = openId === t.id;
        const [label, cls] = !isOpen && isUnread(t) ? ["New reply", "bg-[#E0463B] text-white"] : t.status === "open" ? ["Sent · waiting for Marcus", STATUS_STYLE.open[1]] : t.status === "answered" ? ["Marcus replied", STATUS_STYLE.answered[1]] : STATUS_STYLE.closed;
        return (
          <div key={t.id} className="border-t border-[#e5ece3] first:border-t-0">
            <button onClick={() => { setOpenId(isOpen ? null : t.id); if (!isOpen) markSeen(t); }} className="w-full text-left py-3 cursor-pointer">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-extrabold text-[#16241c] truncate">{t.subject}</span>
                <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold", cls)}>{label}</span>
              </div>
              <div className="text-[11.5px] font-bold text-[#7b8a80]">{when(t.updatedAt)}</div>
            </button>
            {isOpen && (
              <div className="pb-3">
                <Thread ticket={t} viewer="customer" placeholder="Add a message for Marcus…"
                  onReply={async (text, images) => {
                    const r = await fetch("/api/support/mine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, text, images }) });
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok) return j.error ?? "Couldn't send";
                    setTickets((xs) => (xs ?? []).map((x) => (x.id === t.id ? j.ticket : x)));
                    return null;
                  }} />
              </div>
            )}
          </div>
        );
      })}
      <p className="text-[12px] font-semibold text-[#5d6f63] mt-1">Need something new? <Link href="/help" className="text-[#2E6FE0] font-extrabold">Help Center → Talk to a person</Link></p>
    </section>
  );
}
