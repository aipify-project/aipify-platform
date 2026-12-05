/**
 * Markets are a separate dimension from languages.
 * URL slug ≠ locale id. Flags come from market metadata, not language→country guessing.
 *
 * Canonical indexed prefixes document current Production reality.
 * Proposed prefixes (e.g. /dk instead of /da) require explicit owner YES before cutover.
 */

import {
  LOCALE_FLAGS,
  PUBLIC_FOOTER_FLAG_FILES,
} from "@/lib/i18n/public-locales";
import type { LanguageLifecycleStatus, MarketRegistryRow } from "./types";

export type MarketRegistryOptions = {
  extras?: Array<Partial<MarketRegistryRow> & Pick<MarketRegistryRow, "id" | "primaryLocaleId" | "urlPrefix">>;
  statusOverrides?: Record<string, LanguageLifecycleStatus>;
};

function flagForMarket(countryOrLocale: string): {
  flagSrc: string | null;
  flagEmoji: string | null;
} {
  const key = countryOrLocale.toLowerCase();
  const localeKey = key === "dk" ? "da" : key === "se" ? "sv" : key === "ua" ? "uk" : key;
  return {
    flagSrc: PUBLIC_FOOTER_FLAG_FILES[localeKey as keyof typeof PUBLIC_FOOTER_FLAG_FILES] ?? null,
    flagEmoji: LOCALE_FLAGS[localeKey as keyof typeof LOCALE_FLAGS] ?? null,
  };
}

/**
 * Bootstrap markets aligned with current public enabled locales.
 * `dk` is documented as a proposed URL prefix for Danish — not live canonical.
 */
function bootstrapMarkets(
  statusOverrides?: Record<string, LanguageLifecycleStatus>,
): MarketRegistryRow[] {
  const rows: MarketRegistryRow[] = [
    {
      id: "no",
      countryCode: "NO",
      primaryLocaleId: "no",
      urlPrefix: "no",
      canonicalIndexed: true,
      proposedUrlPrefix: null,
      regionLabel: "Norway",
      timezone: "Europe/Oslo",
      currencyCode: "NOK",
      publishStatus: statusOverrides?.no ?? "published",
      ...flagForMarket("no"),
      sortOrder: 10,
    },
    {
      id: "se",
      countryCode: "SE",
      primaryLocaleId: "sv",
      urlPrefix: "sv",
      canonicalIndexed: true,
      proposedUrlPrefix: "se",
      regionLabel: "Sweden",
      timezone: "Europe/Stockholm",
      currencyCode: "SEK",
      publishStatus: statusOverrides?.se ?? "published",
      ...flagForMarket("sv"),
      sortOrder: 20,
    },
    {
      id: "dk",
      countryCode: "DK",
      primaryLocaleId: "da",
      urlPrefix: "da",
      canonicalIndexed: true,
      proposedUrlPrefix: "dk",
      regionLabel: "Denmark",
      timezone: "Europe/Copenhagen",
      currencyCode: "DKK",
      publishStatus: statusOverrides?.dk ?? "published",
      ...flagForMarket("da"),
      sortOrder: 30,
    },
    {
      id: "en",
      countryCode: null,
      primaryLocaleId: "en",
      urlPrefix: "en",
      canonicalIndexed: true,
      proposedUrlPrefix: null,
      regionLabel: "International (English)",
      timezone: "UTC",
      currencyCode: "USD",
      publishStatus: statusOverrides?.en ?? "published",
      flagSrc: PUBLIC_FOOTER_FLAG_FILES.en,
      flagEmoji: LOCALE_FLAGS.en,
      sortOrder: 40,
    },
    {
      id: "es",
      countryCode: "ES",
      primaryLocaleId: "es",
      urlPrefix: "es",
      canonicalIndexed: true,
      proposedUrlPrefix: null,
      regionLabel: "Spain",
      timezone: "Europe/Madrid",
      currencyCode: "EUR",
      publishStatus: statusOverrides?.es ?? "published",
      ...flagForMarket("es"),
      sortOrder: 50,
    },
    {
      id: "pl",
      countryCode: "PL",
      primaryLocaleId: "pl",
      urlPrefix: "pl",
      canonicalIndexed: true,
      proposedUrlPrefix: null,
      regionLabel: "Poland",
      timezone: "Europe/Warsaw",
      currencyCode: "PLN",
      publishStatus: statusOverrides?.pl ?? "published",
      ...flagForMarket("pl"),
      sortOrder: 60,
    },
    {
      id: "ua",
      countryCode: "UA",
      primaryLocaleId: "uk",
      urlPrefix: "uk",
      canonicalIndexed: true,
      proposedUrlPrefix: "ua",
      regionLabel: "Ukraine",
      timezone: "Europe/Kyiv",
      currencyCode: "UAH",
      publishStatus: statusOverrides?.ua ?? "published",
      ...flagForMarket("uk"),
      sortOrder: 70,
    },
  ];
  return rows;
}

export function getGlobalMarketDefinitions(
  options: MarketRegistryOptions = {},
): MarketRegistryRow[] {
  const rows = bootstrapMarkets(options.statusOverrides);
  const known = new Set(rows.map((row) => row.id));

  for (const extra of options.extras ?? []) {
    const id = extra.id.trim().toLowerCase();
    if (!id || known.has(id)) continue;
    known.add(id);
    const flags = flagForMarket(extra.countryCode ?? extra.primaryLocaleId);
    rows.push({
      id,
      countryCode: extra.countryCode ?? null,
      primaryLocaleId: extra.primaryLocaleId,
      urlPrefix: extra.urlPrefix.replace(/^\//, ""),
      canonicalIndexed: extra.canonicalIndexed ?? false,
      proposedUrlPrefix: extra.proposedUrlPrefix ?? null,
      regionLabel: extra.regionLabel ?? id.toUpperCase(),
      timezone: extra.timezone ?? "UTC",
      currencyCode: extra.currencyCode ?? "USD",
      publishStatus: extra.publishStatus ?? "draft",
      flagSrc: extra.flagSrc ?? flags.flagSrc,
      flagEmoji: extra.flagEmoji ?? flags.flagEmoji,
      sortOrder: extra.sortOrder ?? 900,
    });
  }

  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

export function listPublishedMarkets(options?: MarketRegistryOptions): MarketRegistryRow[] {
  return getGlobalMarketDefinitions(options).filter((row) => row.publishStatus === "published");
}

export function resolveMarketByUrlPrefix(
  prefix: string | null | undefined,
  options?: MarketRegistryOptions,
): MarketRegistryRow | null {
  if (!prefix) return null;
  const key = prefix.replace(/^\//, "").toLowerCase();
  return (
    getGlobalMarketDefinitions(options).find(
      (row) =>
        row.urlPrefix === key ||
        row.proposedUrlPrefix === key ||
        row.id === key,
    ) ?? null
  );
}

export function listCanonicalIndexedUrlPrefixes(options?: MarketRegistryOptions): string[] {
  return listPublishedMarkets(options)
    .filter((row) => row.canonicalIndexed)
    .map((row) => row.urlPrefix);
}

/** Migration candidates that must not go live without owner YES. */
export function listProposedUrlPrefixMigrations(
  options?: MarketRegistryOptions,
): Array<{ marketId: string; current: string; proposed: string }> {
  return getGlobalMarketDefinitions(options)
    .filter((row) => row.proposedUrlPrefix && row.proposedUrlPrefix !== row.urlPrefix)
    .map((row) => ({
      marketId: row.id,
      current: row.urlPrefix,
      proposed: row.proposedUrlPrefix as string,
    }));
}
