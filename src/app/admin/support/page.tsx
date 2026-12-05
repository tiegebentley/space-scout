"use client";
// Master-only support inbox: every "Talk to a person" conversation, with
// replies sent from here (the customer gets them by email, and in the app if
// they're signed in). ?t=<id> opens one conversation (links in alert emails).
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";
import { Thread, STATUS_STYLE, when, type Ticket } from "@/components/support/Thread";
import { SupportStatus } from "@/components/help/TalkToPerson";

const FILTERS = [["open", "Waiting"], ["answered", "Answered"], ["closed", "Closed"], ["all", "All"]] as const;

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/admin/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Something went wrong");
  return j as { ticket: Ticket; emailed?: boolean };
}

function Inbox() {
  const params = useSearchParams();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("open");
  const [openId, setOpenId] = useState<string | null>(params.get("t"));
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/support").then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setTickets(j.tickets))).catch(() => setErr("Couldn't load messages"));
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);

  const shown = useMemo(() => (tickets ?? []).filter((t) => filter === "all" || t.status === filter), [tickets, filter]);
  const count = (s: string) => (tickets ?? []).filter((t) => s === "all" || t.status === s).length;
  const replace = (t: Ticket) => setTickets((xs) => (xs ?? []).map((x) => (x.id === t.id ? t : x)));

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/account" label="Account" />
        <div className="flex items-center justify-between gap-3 mt-2 mb-1">
          <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c]">Support inbox</h1>
          <Link href="/admin/feedback" className="shrink-0 rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-sm font-extrabold px-3 py-2">Feedback</Link>
        </div>
        <SupportStatus className="mb-4 text-[#16241c]" />
        <div className="flex flex-wrap gap-2 mb-4">
          {FILTERS.map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={clsx("rounded-xl px-3 py-2 text-sm font-extrabold border-2 cursor-pointer",
              filter === k ? "bg-[#16241c] text-white border-[#16241c]" : "bg-white text-[#16241c] border-[#e5ece3]")}>
              {label} ({count(k)})
            </button>
          ))}
        </div>
        {err && <div className="rounded-xl bg-[#fdecea] text-[#E0463B] font-bold text-sm p-3 mb-4">{err}</div>}
        {note && <div className="rounded-xl bg-[#eafaef] text-[#1F6E3D] font-bold text-sm p-3 mb-4">{note}</div>}
        {!tickets && !err && <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>}
        {tickets && shown.length === 0 && <p className="text-sm font-bold text-[#5d6f63]">{filter === "open" ? "Nothing waiting. Nice work." : "Nothing here."}</p>}

        {shown.map((t) => {
          const isOpen = openId === t.id;
          const [label, cls] = STATUS_STYLE[t.status];
          const last = t.messages[t.messages.length - 1];
          return (
            <div key={t.id} className={clsx("rounded-2xl bg-white border-2 mb-3", isOpen ? "border-[#2E6FE0]" : "border-[#e5ece3]")}>
              <button onClick={() => setOpenId(isOpen ? null : t.id)} className="w-full text-left p-4 cursor-pointer">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[15px] font-extrabold text-[#16241c]">{t.name || t.email}</span>
                  <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-extrabold", cls)}>{label}</span>
                </div>
                <div className="text-[13px] font-semibold text-[#5d6f63] mt-0.5 truncate">
                  {last.from === "support" ? "You: " : ""}{last.text}
                </div>
                <div className="text-[11.5px] font-bold text-[#7b8a80] mt-1">{when(t.updatedAt)} · {t.messages.length} message{t.messages.length === 1 ? "" : "s"}</div>
              </button>
              {isOpen && (
                <div className="px-4 pb-4 border-t border-[#e5ece3] pt-3">
                  <p className="text-[12px] font-bold text-[#5d6f63] mb-3">
                    <a className="text-[#2E6FE0]" href={`mailto:${t.email}`}>{t.email}</a>
                    {t.userId ? " · signed-in user (sees replies in the app too)" : " · not signed in (replies go by email)"}
                    {t.page ? ` · sent from ${t.page}` : ""}
                  </p>
                  <Thread ticket={t} viewer="support" placeholder={`Reply to ${t.name?.split(/\s+/)[0] || "them"}… (sent by email from marcus@)`}
                    onReply={async (text, images) => {
                      try { const j = await post({ id: t.id, action: "reply", text, images }); replace(j.ticket); setNote(j.emailed ? "Reply sent." : "Saved, but the email didn't send. Check Resend."); return null; }
                      catch (e) { return (e as Error).message; }
                    }} />
                  <div className="flex flex-wrap gap-2 mt-3">
                    {t.status !== "closed" && <button onClick={async () => { try { replace((await post({ id: t.id, action: "status", status: "closed" })).ticket); } catch (e) { setErr((e as Error).message); } }}
                      className="rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-xs font-extrabold px-3 py-2 cursor-pointer">Mark closed</button>}
                    {t.status !== "open" && <button onClick={async () => { try { replace((await post({ id: t.id, action: "status", status: "open" })).ticket); } catch (e) { setErr((e as Error).message); } }}
                      className="rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-xs font-extrabold px-3 py-2 cursor-pointer">Mark waiting</button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}

export default function SupportInboxPage() {
  return <Suspense fallback={<main className="flex-1 p-4" />}><Inbox /></Suspense>;
}
