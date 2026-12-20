/**
 * Calendar view helpers for Kompis presentation.
 * Dates stay in the trusted timezone; no booking writes.
 */

export type KompisCalendarView = "agenda" | "day" | "week" | "month";

export function dateKeyInTimeZone(iso: string, timeZone: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayKeyInTimeZone(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

export function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function shiftDateKey(key: string, days: number): string {
  const parsed = parseDateKey(key);
  if (!parsed) return key;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days));
  return utc.toISOString().slice(0, 10);
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const utc = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1 };
}

/** Monday-first month cells, including leading/trailing days. */
export function monthGridKeys(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const weekday = first.getUTCDay() || 7;
  const start = new Date(Date.UTC(year, month - 1, 1 - (weekday - 1)));
  return Array.from({ length: 42 }, (_, index) => {
    const cell = new Date(start.getTime() + index * 86400000);
    return cell.toISOString().slice(0, 10);
  });
}

export function weekDayKeys(anchorKey: string): string[] {
  const parsed = parseDateKey(anchorKey);
  if (!parsed) return [];
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const weekday = utc.getUTCDay() || 7;
  const monday = shiftDateKey(anchorKey, 1 - weekday);
  return Array.from({ length: 7 }, (_, index) => shiftDateKey(monday, index));
}

export function formatDateKeyLabel(key: string, locale: string, timeZone: string): string {
  const parsed = parseDateKey(key);
  if (!parsed) return key;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12));
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(utc);
}
