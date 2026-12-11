"use client";
// Help assistant: a chat panel that answers from the Help Center articles
// (via /api/help/chat) with exact steps and links.
//   <HelpChatBubble />  floating button + panel, mounted app-wide (hidden in games)
//   <HelpChat embedded /> full-height panel for the website's iframe (/help/chat)
//   openHelpChat(text?)  open the bubble from anywhere (optionally pre-filled)
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { Markdown } from "./Markdown";
import { SUPPORT_EMAIL } from "@/data/help/articles";
import { TalkToPerson } from "./TalkToPerson";
import { unreadCount, UNREAD_EVENT } from "@/lib/supportUnread";

type Msg = { role: "user" | "assistant"; content: string };
const STORE = "siq_help_chat_v1";
const OPEN_EVENT = "siq:open-help-chat";
const SUGGESTIONS = [
  "How does the free trial work?",
  "How do I cancel my subscription?",
  "How do I join my coach's team?",
  "I forgot my password",
];
const GREETING = "Hi! I'm the Soccer IQ Lab help assistant. Ask me anything about your account, billing, teams, lessons or games, and I'll give you the exact steps.";

export function openHelpChat(prefill?: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: prefill ?? "" }));
}

export function AskAssistantButton({ label = "Ask the help assistant" }: { label?: string }) {
  return (
    <button onClick={() => openHelpChat()} className="rounded-xl bg-[#1F6E3D] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer hover:bg-[#1a5e34]">
      💬 {label}
    </button>
  );
}

// Screens where a floating button would cover game controls or the editor.
function hiddenOn(path: string): boolean {
  if (/^\/(play|drills|author|help\/chat)(\/|$)/.test(path)) return true;
  if (/^\/games\/(play|build)(\/|$)/.test(path)) return true;
  // A lesson in progress (/learn/<lessonId>), but not /learn or /learn/course/…
  if (/^\/learn\/(?!course\/|category\/)[^/]+/.test(path)) return true;
  return false;
}

/** Number of support replies not yet read; re-checks every 2 minutes, on focus and when one is read. */
export function useSupportUnread(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const check = () => { unreadCount().then((c) => alive && setN(c)).catch(() => {}); };
    check();
    const t = setInterval(check, 120_000);
    window.addEventListener("focus", check);
    window.addEventListener(UNREAD_EVENT, check);
    return () => { alive = false; clearInterval(t); window.removeEventListener("focus", check); window.removeEventListener(UNREAD_EVENT, check); };
  }, []);
  return n;
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#E0463B] text-white text-[11px] font-extrabold grid place-items-center ring-2 ring-white" aria-label={`${n} new message${n > 1 ? "s" : ""}`}>{n}</span>;
}

export function HelpChatBubble() {
  const unread = useSupportUnread();
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [prefill, setPrefill] = useState("");
  useEffect(() => {
    const h = (e: Event) => { setPrefill(String((e as CustomEvent).detail ?? "")); setOpen(true); };
    window.addEventListener(OPEN_EVENT, h);
    return () => window.removeEventListener(OPEN_EVENT, h);
  }, []);
  // Get out of the way while the page scrolls down (so it never sits on a button
  // you're scrolling to); slide back when you scroll up or stop for a moment.
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY, t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > lastY + 4) setTucked(true); else if (y < lastY - 4) setTucked(false);
      lastY = y;
      clearTimeout(t); t = setTimeout(() => setTucked(false), 1200);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(t); };
  }, []);
  // The open chat is its own history step, so the phone's Back button (or swipe)
  // closes it and leaves you on the page you were on.
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...(window.history.state ?? {}), siqHelp: true }, "");
    const onPop = () => setOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);
  const close = useCallback(() => {
    if ((window.history.state as { siqHelp?: boolean } | null)?.siqHelp) window.history.back(); // popstate closes it
    else setOpen(false);
  }, []);
  const hidden = hiddenOn(path);
  if (hidden && !open) return null;
  return (
    <>
      {/* Room at the end of every page, so the last buttons can scroll clear of the bubble. */}
      {!hidden && <div aria-hidden className="h-20 shrink-0" />}
      {open && (
        <div className="fixed z-[60] inset-0 sm:inset-auto sm:bottom-24 sm:right-5 sm:w-[390px] sm:h-[min(620px,calc(100dvh-120px))] sm:rounded-2xl overflow-hidden shadow-[0_18px_50px_rgba(20,60,35,.35)] bg-white flex flex-col">
          <HelpChat onClose={close} prefill={prefill} onNavigate={() => { if (window.innerWidth < 640) setOpen(false); }} />
        </div>
      )}
      {!hidden && (
        <button onClick={() => (open ? close() : setOpen(true))} aria-label={open ? "Close help" : unread ? `Open help chat, ${unread} new message${unread > 1 ? "s" : ""}` : "Open help chat"}
          className={clsx("fixed z-[61] bottom-4 right-4 sm:bottom-5 sm:right-5 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1F6E3D] text-white shadow-lg grid place-items-center cursor-pointer hover:bg-[#1a5e34] transition-[transform,opacity] duration-300",
            open && "hidden sm:grid", tucked && !open && "translate-x-[calc(100%+1.25rem)] opacity-0 pointer-events-none")}
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          {!open && <Badge n={unread} />}
          {open ? <span className="text-2xl leading-none">×</span> : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          )}
        </button>
      )}
    </>
  );
}

export function HelpChat({ onClose, prefill = "", embedded = false, onNavigate }: {
  onClose?: () => void; prefill?: string; embedded?: boolean; onNavigate?: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(prefill);
  const [person, setPerson] = useState(false);
  useEffect(() => { unreadCount().then((c) => { if (c) setPerson(true); }).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Keep the conversation for this browser tab (survives page changes).
  useEffect(() => {
    try { const s = localStorage.getItem(STORE); if (s) setMsgs(JSON.parse(s)); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(msgs.slice(-20))); } catch { /* storage unavailable */ }
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);
  useEffect(() => { if (prefill) setInput(prefill); inputRef.current?.focus(); }, [prefill]);

  const send = useCallback(async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setErr(null);
    const history: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/help/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12), page: typeof window !== "undefined" ? window.location.pathname : "" }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error || "The assistant is unavailable right now.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs((m) => { const c = m.slice(); c[c.length - 1] = { role: "assistant", content: acc }; return c; });
      }
      if (!acc.trim()) throw new Error("No answer came back. Please try again.");
    } catch (e) {
      setMsgs((m) => (m[m.length - 1]?.role === "assistant" && !m[m.length - 1].content ? m.slice(0, -1) : m));
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [busy, msgs]);

  const reset = () => { setMsgs([]); setErr(null); try { localStorage.removeItem(STORE); } catch { /* ignore */ } };
  const lastQ = [...msgs].reverse().find((m) => m.role === "user")?.content ?? "";
  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Soccer IQ Lab help")}&body=${encodeURIComponent(lastQ ? `My question: ${lastQ}\n\n` : "")}`;

  return (
    <div className={clsx("flex flex-col h-full min-h-0 bg-[#f6faf5]", embedded && "h-dvh")}>
      <header className="flex items-center gap-2 px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)] sm:pt-3 bg-gradient-to-r from-[#1F6E3D] to-[#2B8A4E] text-white">
        {onClose && !embedded && (
          <button onClick={onClose} aria-label="Back" className="sm:hidden -ml-1 flex items-center gap-0.5 rounded-lg bg-white/15 pl-1.5 pr-2.5 py-1.5 text-[13px] font-extrabold cursor-pointer">
            <span className="text-lg leading-none">‹</span> Back
          </button>
        )}
        <span className={clsx("text-xl", onClose && !embedded && "hidden sm:inline")} aria-hidden>⚽</span>
        <div className="flex-1 min-w-0">
          <p className="font-[Fredoka] font-semibold text-[16px] leading-tight">Soccer IQ Lab Help</p>
          <p className="text-[11px] font-bold opacity-85">Answers from our Help Center</p>
        </div>
        {msgs.length > 0 && <button onClick={reset} className="text-[11px] font-extrabold rounded-lg bg-white/15 px-2.5 py-1.5 cursor-pointer">New chat</button>}
        {onClose && <button onClick={onClose} aria-label="Close help" className="w-8 h-8 rounded-lg bg-white/15 text-xl leading-none cursor-pointer">×</button>}
      </header>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-3" aria-live="polite">
        {person ? (
          <div className="rounded-2xl bg-white border border-[rgba(20,60,35,.1)] p-3">
            <p className="font-extrabold text-[14px] text-[#16241c] mb-1">Talk to a person</p>
            <TalkToPerson compact onDone={() => setPerson(false)} />
          </div>
        ) : (<>
        <Bubble role="assistant">{GREETING}</Bubble>
        {msgs.length === 0 && (
          <div className="flex flex-wrap gap-1.5 pl-1">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-full bg-white border border-[#2B8A4E55] text-[#1F6E3D] text-[12.5px] font-bold px-3 py-1.5 cursor-pointer hover:bg-[#eafaef]">{s}</button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <Bubble key={i} role={m.role}>
            {m.role === "assistant"
              ? (m.content ? <Markdown text={m.content} compact onNavigate={onNavigate} newTab={embedded} /> : <Typing />)
              : m.content}
          </Bubble>
        ))}
        {err && <p className="text-[12.5px] font-bold text-[#C0392B] px-1">{err} You can also email <a href={mail} className="underline">{SUPPORT_EMAIL}</a>.</p>}
        </>)}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="border-t border-[rgba(20,60,35,.1)] bg-white p-2.5 pb-[max(env(safe-area-inset-bottom),10px)] sm:pb-2.5">
        <div className="flex items-end gap-2">
          <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value.slice(0, 1500))} rows={1}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
            placeholder="Ask a question…" aria-label="Your question"
            className="flex-1 resize-none max-h-28 rounded-xl border-2 border-[rgba(20,60,35,.12)] px-3 py-2 text-[14px] font-semibold" />
          <button type="submit" disabled={busy || !input.trim()} className="rounded-xl bg-[#1F6E3D] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer disabled:opacity-40">
            {busy ? "…" : "Send"}
          </button>
        </div>
        <p className="text-[10.5px] font-semibold text-[#7b8a80] mt-1.5 px-1">
          AI answers can be wrong. Need a person? <button type="button" onClick={() => setPerson(true)} className="font-extrabold text-[#2E6FE0] underline cursor-pointer">Talk to a person</button> · <Link href="/help" target={embedded ? "_blank" : undefined} onClick={onNavigate} className="font-extrabold text-[#2E6FE0] underline">Help Center</Link>
        </p>
      </form>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={clsx("flex", role === "user" ? "justify-end" : "justify-start")}>
      <div className={clsx("max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed font-semibold",
        role === "user" ? "bg-[#1F6E3D] text-white rounded-br-md whitespace-pre-wrap" : "bg-white text-[#33433a] border border-[rgba(20,60,35,.1)] rounded-bl-md")}>
        {children}
      </div>
    </div>
  );
}

function Typing() {
  return <span className="inline-flex gap-1 py-1" aria-label="Thinking">{[0, 1, 2].map((i) => <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#2B8A4E] animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}</span>;
}
