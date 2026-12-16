/**
 * Trusted local clock for authenticated / public Platform Kompis prompts.
 * Locale → IANA timezone. Never invents business facts — time only.
 */

const LOCALE_TIMEZONE: Record<string, string> = {
  no: "Europe/Oslo",
  nb: "Europe/Oslo",
  nn: "Europe/Oslo",
  sv: "Europe/Stockholm",
  da: "Europe/Copenhagen",
  pl: "Europe/Warsaw",
  uk: "Europe/Kyiv",
  en: "Europe/Oslo",
};

export function resolveKompisTrustedTimeZone(locale: string): string {
  const key = locale.trim().toLowerCase().split("-")[0] ?? "en";
  return LOCALE_TIMEZONE[key] ?? "Europe/Oslo";
}

export function formatKompisTrustedLocalClock(
  locale: string,
  at: Date = new Date(),
): { timeZone: string; isoUtc: string; localDisplay: string } {
  const timeZone = resolveKompisTrustedTimeZone(locale);
  const isoUtc = at.toISOString();
  const localDisplay = new Intl.DateTimeFormat(locale || "en", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(at);
  return { timeZone, isoUtc, localDisplay };
}
