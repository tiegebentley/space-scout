// "Free lesson of the week" for players whose trial has ended: the most recently
// released lesson (latest releaseDates day that's today or earlier, and not
// hidden). Expired players can open just this one lesson, so they keep seeing
// what's new. Shared by the proxy (server) and the subscribe page (client).
export interface ReleaseInfo { releaseDates?: Record<string, string>; hiddenLessons?: string[] }

export function todayET(d = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // YYYY-MM-DD
}

export function freeLessonId(s: ReleaseInfo | null | undefined, today = todayET()): string | null {
  const hidden = new Set(s?.hiddenLessons ?? []);
  let best: string | null = null, bestDay = "";
  for (const [id, day] of Object.entries(s?.releaseDates ?? {})) {
    if (hidden.has(id) || day > today) continue;
    if (day > bestDay || (day === bestDay && best !== null && id > best)) { best = id; bestDay = day; }
  }
  return best;
}

/** Lessons released after a given day (for the "what you missed" email). */
export function releasedSince(s: ReleaseInfo | null | undefined, sinceDay: string, today = todayET()): string[] {
  const hidden = new Set(s?.hiddenLessons ?? []);
  return Object.entries(s?.releaseDates ?? {})
    .filter(([id, day]) => !hidden.has(id) && day > sinceDay && day <= today)
    .sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(([id]) => id);
}
