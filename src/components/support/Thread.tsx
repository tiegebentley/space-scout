"use client";
// One support conversation: the messages plus a reply box. Shared by the
// admin support inbox and the customer's Account page.
import { useState } from "react";
import { clsx } from "clsx";

export interface TicketMsg { from: "customer" | "support"; text: string; at: string }
export interface Ticket {
  id: string; createdAt: string; updatedAt: string; status: "open" | "answered" | "closed";
  userId: string | null; email: string; name: string | null; page: string; subject: string; messages: TicketMsg[];
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

export const STATUS_STYLE: Record<Ticket["status"], [string, string]> = {
  open: ["Waiting for reply", "bg-[#fff6e0] text-[#9a6b00]"],
  answered: ["Answered", "bg-[#eafaef] text-[#1F6E3D]"],
  closed: ["Closed", "bg-[#eef1ef] text-[#5d6f63]"],
};

export function Thread({ ticket, viewer, onReply, placeholder }: {
  ticket: Ticket; viewer: "support" | "customer";
  onReply: (text: string) => Promise<string | null>; placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const theirName = viewer === "support" ? ticket.name || ticket.email : "Marcus";

  async function send() {
    setBusy(true); setErr("");
    const e = await onReply(text.trim());
    setBusy(false);
    if (e) setErr(e); else setText("");
  }

  return (
    <div className="flex flex-col gap-2">
      {ticket.messages.map((m, i) => {
        const mine = m.from === viewer;
        return (
          <div key={i} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
            <div className={clsx("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold leading-relaxed whitespace-pre-wrap",
              mine ? "bg-[#1F6E3D] text-white rounded-br-md" : "bg-[#f3f7f1] text-[#16241c] rounded-bl-md")}>
              <div className={clsx("text-[11px] font-extrabold mb-0.5", mine ? "text-white/75" : "text-[#5d6f63]")}>
                {mine ? "You" : theirName} · {when(m.at)}
              </div>
              {m.text}
            </div>
          </div>
        );
      })}
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? "Write a reply…"}
        className="w-full rounded-xl border-2 border-[rgba(20,60,35,.12)] px-3 py-2 text-[14px] font-semibold mt-1" />
      {err && <p className="text-[12.5px] font-bold text-[#C0392B]">{err}</p>}
      <div>
        <button disabled={busy || !text.trim()} onClick={send} className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer disabled:opacity-40">
          {busy ? "Sending…" : viewer === "support" ? "Send reply" : "Send"}
        </button>
      </div>
    </div>
  );
}
