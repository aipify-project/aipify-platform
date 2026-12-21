import { LOCALES, type Locale } from "@/lib/i18n/config";
import { isBcp47LocaleTagFormat } from "@/lib/platform-kompis/locale-contract";

const ALLOWED = new Set<string>(LOCALES);

export function isCspShareLocale(value: string | null | undefined): value is Locale {
  return typeof value === "string" && ALLOWED.has(value);
}

/** Well-formed marketing language tags, including newly activated GLC locales. */
export function isCspShareLocaleTag(value: string | null | undefined): boolean {
  return typeof value === "string" && isBcp47LocaleTagFormat(value.trim().toLowerCase());
}

/**
 * Copies a well-formed marketing language onto a redirect.
 * Does not read or write attribution cookies, partner ids, or capture payloads.
 */
export function appendAllowlistedShareLocale(target: URL, lang: string | null | undefined): void {
  if (!isCspShareLocaleTag(lang)) return;
  target.searchParams.set("lang", lang!.trim().toLowerCase());
}
