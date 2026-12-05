// Live support hours (Eastern time). Marcus answers "Talk to a person" messages.
// Change SUPPORT_WINDOWS / SUPPORT_DAYS here and every screen and email follows.
export const SUPPORT_TZ = "America/New_York";
export const SUPPORT_WINDOWS: [number, number][] = [[8, 17], [20, 21]]; // 8:00 AM–5:00 PM, 8:00–9:00 PM
export const SUPPORT_DAYS = [1, 2, 3, 4, 5]; // Monday to Friday (0 = Sunday)
export const SUPPORT_HOURS_LABEL = "8:00 AM–5:00 PM and 8:00–9:00 PM Eastern";
export const SUPPORT_DAYS_LABEL = "Monday to Friday";

function nowET(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: SUPPORT_TZ, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { day, h: Number(p.hour) + Number(p.minute) / 60 };
}

export function supportOpen(d = new Date()): boolean {
  const { day, h } = nowET(d);
  return SUPPORT_DAYS.includes(day) && SUPPORT_WINDOWS.some(([a, b]) => h >= a && h < b);
}

/** e.g. "at 8:00 PM" or "tomorrow at 8:00 AM" */
export function nextOpenLabel(d = new Date()): string {
  const Q = 15 * 60_000, base = Math.ceil((d.getTime() + 1) / Q) * Q; // next quarter hour
  for (let step = 0; step <= 8 * 24 * 4; step++) {
    const t = new Date(base + step * Q);
    if (supportOpen(t)) {
      const time = t.toLocaleTimeString("en-US", { timeZone: SUPPORT_TZ, hour: "numeric", minute: "2-digit" });
      const sameDay = t.toLocaleDateString("en-US", { timeZone: SUPPORT_TZ }) === d.toLocaleDateString("en-US", { timeZone: SUPPORT_TZ });
      return `${sameDay ? "today" : "tomorrow"} at ${time} Eastern`.replace(/^tomorrow/, (m) => (t.getTime() - d.getTime() > 36 * 3600_000 ? t.toLocaleDateString("en-US", { timeZone: SUPPORT_TZ, weekday: "long" }) : m));
    }
  }
  return "soon";
}
