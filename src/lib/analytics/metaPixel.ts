// Meta Pixel for the Soccer IQ Lab web app (ads measurement).
// Loads only in a normal browser, never inside the Capacitor phone app
// (app-store tracking rules), and never on localhost.
export const META_PIXEL_ID = "1049769057515067";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };

export function pixelAllowed(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  try { if (w.Capacitor?.isNativePlatform?.()) return false; } catch { /* ignore */ }
  if (/^capacitor:|^ionic:/.test(window.location.protocol)) return false;
  if (/localhost|127\.0\.0\.1/.test(window.location.hostname)) return false;
  return true;
}

export function loadMetaPixel() {
  if (!pixelAllowed()) return;
  const w = window as unknown as { fbq?: Fbq; _fbq?: Fbq };
  if (w.fbq) return;
  const n: Fbq = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args); else (n.queue as unknown[]).push(args);
  } as Fbq;
  n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
  w.fbq = n; w._fbq = n;
  const s = document.createElement("script");
  s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  n("init", META_PIXEL_ID);
}

export function trackPixel(event: string, params?: Record<string, unknown>) {
  if (!pixelAllowed()) return;
  const w = window as unknown as { fbq?: Fbq };
  if (!w.fbq) loadMetaPixel();
  w.fbq?.("track", event, params || {});
}
