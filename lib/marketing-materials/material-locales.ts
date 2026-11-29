/**
 * Material content locales — distinct from Aipify UI locale.
 * Driven by the authoritative Core/i18n registry so Platform can add languages
 * without hardcoding a fixed 7-language picker in panels.
 */

import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { LOCALE_FLAGS, PUBLIC_FOOTER_FLAG_FILES } from "@/lib/i18n/public-locales";

/** Explicit language-neutral material value (not a UI locale). */
export const MARKETING_MATERIALS_LANGUAGE_NEUTRAL_ID = "und" as const;

export type MarketingMaterialLocaleId = Locale | typeof MARKETING_MATERIALS_LANGUAGE_NEUTRAL_ID | string;

export type MarketingMaterialLocaleDefinition = {
  id: MarketingMaterialLocaleId;
  bcp47: string;
  displayName: string;
  /** Flag asset when known; null → UI shows neutral globe (never guess a country). */
  flagSrc: string | null;
  flagEmoji: string | null;
  active: boolean;
  sortOrder: number;
};

type RegistryOptions = {
  /** Extra synthetic/active locales for fixtures or future Core rows (BCP47-ish ids). */
  extraActive?: Array<{
    id: string;
    bcp47?: string;
    displayName: string;
    flagSrc?: string | null;
    flagEmoji?: string | null;
    sortOrder?: number;
  }>;
  /** Inactive locale ids that remain in history but cannot be chosen for new publishes. */
  inactiveIds?: string[];
};

function baseRegistry(): MarketingMaterialLocaleDefinition[] {
  return LOCALES.map((locale, index) => ({
    id: locale,
    bcp47: locale === "no" ? "nb-NO" : locale,
    displayName: LOCALE_LABELS[locale],
    flagSrc: PUBLIC_FOOTER_FLAG_FILES[locale as keyof typeof PUBLIC_FOOTER_FLAG_FILES] ?? null,
    flagEmoji: LOCALE_FLAGS[locale as keyof typeof LOCALE_FLAGS] ?? null,
    active: true,
    sortOrder: index,
  }));
}

/**
 * Authoritative material-locale catalog for pickers.
 * Does not hardcode a closed set of seven languages beyond what LOCALES already registers.
 */
export function getMarketingMaterialLocaleDefinitions(
  options: RegistryOptions = {},
): MarketingMaterialLocaleDefinition[] {
  const inactive = new Set((options.inactiveIds ?? []).map((id) => id.toLowerCase()));
  const rows = baseRegistry().map((row) =>
    inactive.has(String(row.id).toLowerCase()) ? { ...row, active: false } : row,
  );

  const known = new Set(rows.map((r) => String(r.id).toLowerCase()));
  for (const extra of options.extraActive ?? []) {
    const id = extra.id.trim();
    if (!id) continue;
    const key = id.toLowerCase();
    if (known.has(key)) continue;
    known.add(key);
    rows.push({
      id,
      bcp47: extra.bcp47 ?? id,
      displayName: extra.displayName,
      flagSrc: extra.flagSrc ?? null,
      flagEmoji: extra.flagEmoji ?? null,
      active: !inactive.has(key),
      sortOrder: extra.sortOrder ?? rows.length + 10,
    });
  }

  rows.push({
    id: MARKETING_MATERIALS_LANGUAGE_NEUTRAL_ID,
    bcp47: "und",
    displayName: "Language neutral",
    flagSrc: null,
    flagEmoji: null,
    active: true,
    sortOrder: 10_000,
  });

  return rows.sort((a, b) => a.sortOrder - b.sortOrder || String(a.id).localeCompare(String(b.id)));
}

export function listActiveMarketingMaterialLocales(
  options?: RegistryOptions,
): MarketingMaterialLocaleDefinition[] {
  return getMarketingMaterialLocaleDefinitions(options).filter((row) => row.active);
}

export function resolveMarketingMaterialLocaleDefinition(
  id: string | null | undefined,
  options?: RegistryOptions,
): MarketingMaterialLocaleDefinition | null {
  if (!id) return null;
  const key = id.toLowerCase();
  return (
    getMarketingMaterialLocaleDefinitions(options).find((row) => String(row.id).toLowerCase() === key) ??
    null
  );
}

/** Prefer UI locale when published for the product; otherwise list alternatives (no silent wrong fallback). */
export function preferMaterialLocaleForUi(input: {
  uiLocale: string;
  publishedLocales: string[];
}): { preferred: string | null; alternatives: string[]; missingPreferred: boolean } {
  const published = [...new Set(input.publishedLocales.map((l) => l.trim()).filter(Boolean))];
  if (published.length === 0) {
    return { preferred: null, alternatives: [], missingPreferred: true };
  }
  const ui = input.uiLocale.toLowerCase().split("-")[0];
  const match = published.find((l) => l.toLowerCase() === ui || l.toLowerCase().startsWith(`${ui}-`));
  if (match) {
    return {
      preferred: match,
      alternatives: published.filter((l) => l !== match),
      missingPreferred: false,
    };
  }
  return {
    preferred: null,
    alternatives: published,
    missingPreferred: true,
  };
}

export function isLocaleAllowedForNewPublish(
  id: string,
  options?: RegistryOptions,
): boolean {
  const def = resolveMarketingMaterialLocaleDefinition(id, options);
  return Boolean(def?.active);
}
