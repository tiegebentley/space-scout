"use client";
// Full-height help chat for the website's embedded widget (help-widget.js loads
// this page in an iframe). Links open in a new tab; × asks the parent to close.
import { HelpChat } from "@/components/help/HelpChat";

export default function HelpChatEmbed() {
  return (
    <HelpChat embedded onClose={() => { try { window.parent?.postMessage({ type: "siq-help-close" }, "*"); } catch { /* not framed */ } }} />
  );
}
