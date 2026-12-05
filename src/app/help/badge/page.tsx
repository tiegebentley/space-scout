"use client";
// Invisible page the website's help widget loads in a hidden iframe: it checks
// this browser's support conversations for unread replies and tells the parent
// page, so the chat bubble can show a red badge.
import { useEffect } from "react";
import { unreadCount } from "@/lib/supportUnread";

export default function HelpBadge() {
  useEffect(() => {
    const post = () => unreadCount().then((n) => { try { window.parent?.postMessage({ type: "siq-help-unread", count: n }, "*"); } catch { /* not framed */ } }).catch(() => {});
    post();
    const t = setInterval(post, 120_000);
    return () => clearInterval(t);
  }, []);
  return null;
}
