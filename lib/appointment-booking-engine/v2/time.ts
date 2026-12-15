/**
 * Timezone / DST helpers for booking availability.
 * Uses Intl — no parallel calendar store.
 */

export function parseLocalHmm(hmm: string): { hour: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hmm.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/** Wall-clock parts in a timezone for an instant. */
export function zonedParts(
  utcIso: string,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; dayOfWeek: number } {
  const d = new Date(utcIso);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    dayOfWeek: weekdayMap[parts.weekday ?? ""] ?? 0,
  };
}

/**
 * Convert local Y-M-D + HH:mm in timezone to UTC ISO.
 * Handles DST by probing via Intl offset (iterative refinement).
 */
export function localWallToUtcIso(input: {
  timeZone: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}): string {
  const guess = Date.UTC(
    input.year,
    input.month - 1,
    input.day,
    input.hour,
    input.minute,
    0,
  );
  // Refine: compare zoned parts of guess to desired wall time.
  let t = guess;
  for (let i = 0; i < 3; i += 1) {
    const p = zonedParts(new Date(t).toISOString(), input.timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
    const desired = Date.UTC(
      input.year,
      input.month - 1,
      input.day,
      input.hour,
      input.minute,
      0,
    );
    const delta = desired - asUtc;
    t += delta;
    if (delta === 0) break;
  }
  return new Date(t).toISOString();
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  const as = Date.parse(aStart);
  const ae = Date.parse(aEnd);
  const bs = Date.parse(bStart);
  const be = Date.parse(bEnd);
  if (![as, ae, bs, be].every(Number.isFinite)) return true; // fail closed
  return as < be && bs < ae;
}

export function addMinutesIso(utcIso: string, minutes: number): string {
  return new Date(Date.parse(utcIso) + minutes * 60_000).toISOString();
}
