"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { loadMetaPixel, trackPixel } from "@/lib/analytics/metaPixel";

/** Loads the Meta Pixel once and records a PageView on each client-side route change. */
export function MetaPixel() {
  const path = usePathname();
  useEffect(() => { loadMetaPixel(); }, []);
  useEffect(() => { if (path) trackPixel("PageView"); }, [path]);
  return null;
}
