"use client";
// Full-height help chat for the website's embedded widget (help-widget.js loads
// this page in an iframe). Links open in a new tab; × asks the parent to close.
// It also reports the unread-reply count so the widget's badge clears once read.
import { useEffect } from "react";
import { HelpChat } from "@/components/help/HelpChat";
import { unreadCount, UNREAD_EVENT } from "@/lib/supportUnread";

export default function HelpChatEmbed() {
  useEffect(() => {
    const post = () => unreadCount().then((n) => { try { window.parent?.postMessage({ type: "siq-help-unread", count: n }, "*"); } catch { /* not framed */ } }).catch(() => {});
    window.addEventListener(UNREAD_EVENT, post);
    return () => window.removeEventListener(UNREAD_EVENT, post);
  }, []);
  return (
    <HelpChat embedded onClose={() => { try { window.parent?.postMessage({ type: "siq-help-close" }, "*"); } catch { /* not framed */ } }} />
  );
}
