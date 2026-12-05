/**
 * Companion product naming by locale — Kompis (Nordic) / Buddy (elsewhere).
 * Aligns with Website Kompis embed tone and Sales Partner naming contract.
 */

import type { CompanionProductName } from "./types";

/** Locales that use Kompis as the Companion product name. */
export const KOMPIS_LOCALE_IDS = ["no", "sv", "da"] as const;

export type KompisLocaleId = (typeof KOMPIS_LOCALE_IDS)[number];

export function isKompisLocaleId(localeId: string): localeId is KompisLocaleId {
  return (KOMPIS_LOCALE_IDS as readonly string[]).includes(localeId.toLowerCase());
}

export function resolveCompanionProductName(localeId: string): CompanionProductName {
  return isKompisLocaleId(localeId) ? "Kompis" : "Buddy";
}

export function resolveWebsiteCompanionTitle(localeId: string): string {
  const name = resolveCompanionProductName(localeId);
  return name === "Kompis" ? "Website Kompis" : "Website Buddy";
}
