"use client";
// The one back control used across the app: "← <where it goes>", always in the
// top-left of a screen or overlay.
//   tone="light" — plain text link on the cream content pages
//   tone="dark"  — translucent pill on the green game screens and overlays
// Pass `href` to link somewhere, or `onTap` to run an action (e.g. close a view).
import Link from "next/link";
import { clsx } from "clsx";
import { TapButton } from "./TapButton";

interface Props {
  label: string;
  href?: string;
  onTap?: () => void;
  tone?: "light" | "dark";
  className?: string;
}

export function BackButton({ label, href, onTap, tone = "light", className }: Props) {
  const cls = clsx(
    "inline-flex items-center gap-1.5 shrink-0 font-bold cursor-pointer transition-colors",
    tone === "light"
      ? "text-sm text-[#5d6f63] hover:text-[#1F6E3D] py-1"
      : "h-[34px] px-3 rounded-[10px] bg-white/[.18] border border-white/[.3] text-white font-[Fredoka] text-sm hover:bg-white/[.3]",
    className,
  );
  const inner = (
    <>
      <span aria-hidden className="text-base leading-none">←</span>
      <span>{label}</span>
    </>
  );
  if (href) return <Link href={href} className={cls} aria-label={`Back to ${label}`}>{inner}</Link>;
  return <TapButton onTap={onTap ?? (() => {})} className={cls} aria-label={`Back to ${label}`}>{inner}</TapButton>;
}
