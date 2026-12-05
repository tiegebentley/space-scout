"use client";
// Unread support replies, for the chat bubble's notification badge.
// A conversation is unread when Marcus's latest message is newer than the last
// time this browser opened it. Conversations come from the ones this browser
// started (saved tokens) plus, when signed in, the account's own.
export type SavedThread = { id: string; token: string };
const SAVED = "siq_support_threads_v1";
const SEEN = "siq_support_seen_v1";
export const UNREAD_EVENT = "siq:support-unread";

interface Msg { from: "customer" | "support"; at: string }
interface T { id: string; messages: Msg[]; updatedAt: string }

export function readSaved(): SavedThread[] { try { return JSON.parse(localStorage.getItem(SAVED) || "[]"); } catch { return []; } }
export function writeSaved(x: SavedThread[]) { try { localStorage.setItem(SAVED, JSON.stringify(x.slice(-10))); } catch { /* storage unavailable */ } }
function readSeen(): Record<string, string> { try { return JSON.parse(localStorage.getItem(SEEN) || "{}"); } catch { return {}; } }

export function lastSupportAt(t: T): string | null {
  for (let i = t.messages.length - 1; i >= 0; i--) if (t.messages[i].from === "support") return t.messages[i].at;
  return null;
}
export function isUnread(t: T): boolean {
  const last = lastSupportAt(t);
  return !!last && last > (readSeen()[t.id] ?? "");
}
export function markSeen(t: T) {
  try {
    const s = readSeen(); s[t.id] = new Date().toISOString();
    localStorage.setItem(SEEN, JSON.stringify(s));
  } catch { /* storage unavailable */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(UNREAD_EVENT));
}

export async function fetchThreads(): Promise<T[]> {
  const out = new Map<string, T>();
  await Promise.all([
    ...readSaved().map(async (s) => {
      const r = await fetch(`/api/support/thread?id=${encodeURIComponent(s.id)}&token=${encodeURIComponent(s.token)}`).catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) : null;
      if (j?.ticket) out.set(j.ticket.id, j.ticket);
    }),
    (async () => {
      const r = await fetch("/api/support/mine").catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) : null;
      for (const t of j?.tickets ?? []) out.set(t.id, t);
    })(),
  ]);
  return [...out.values()];
}

export async function unreadCount(): Promise<number> {
  return (await fetchThreads()).filter(isUnread).length;
}
