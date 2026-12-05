/**
 * Public market / SEO readiness — read-only. No GSC writes. No canonical migration.
 */

import {
  getGlobalMarketDefinitions,
  listProposedUrlPrefixMigrations,
  type MarketRegistryOptions,
} from "./market-registry";
import { resolveGlobalLocaleDefinition, type LocaleRegistryOptions } from "./locale-registry";

export type MarketSeoReadinessRow = {
  marketId: string;
  urlPrefix: string;
  proposedUrlPrefix: string | null;
  canonicalIndexed: boolean;
  primaryLocaleId: string;
  localePublished: boolean;
  hreflangTag: string;
  langAttribute: string;
  dirAttribute: "ltr" | "rtl";
  sitemapEligible: boolean;
  gscStatus: "unavailable_read_only";
  migrationBlocked: boolean;
  notes: string[];
};

export type SeoReadinessReport = {
  checkedAt: string;
  gscWritesAllowed: false;
  canonicalMigrationAllowed: false;
  rows: MarketSeoReadinessRow[];
  proposedMigrations: Array<{ marketId: string; current: string; proposed: string }>;
};

export function buildSeoReadinessReport(options?: {
  localeOptions?: LocaleRegistryOptions;
  marketOptions?: MarketRegistryOptions;
}): SeoReadinessReport {
  const checkedAt = new Date().toISOString();
  const markets = getGlobalMarketDefinitions(options?.marketOptions);
  const proposedMigrations = listProposedUrlPrefixMigrations(options?.marketOptions);

  const rows: MarketSeoReadinessRow[] = markets.map((market) => {
    const locale = resolveGlobalLocaleDefinition(market.primaryLocaleId, options?.localeOptions);
    const notes: string[] = [];
    if (!locale || locale.status !== "published") {
      notes.push("primary_locale_not_published");
    }
    if (market.proposedUrlPrefix && market.proposedUrlPrefix !== market.urlPrefix) {
      notes.push(`proposed_prefix_${market.proposedUrlPrefix}_requires_owner_yes`);
    }
    if (!market.canonicalIndexed) {
      notes.push("not_canonical_indexed");
    }

    const localePublished = Boolean(locale && locale.status === "published");
    return {
      marketId: market.id,
      urlPrefix: market.urlPrefix,
      proposedUrlPrefix: market.proposedUrlPrefix,
      canonicalIndexed: market.canonicalIndexed,
      primaryLocaleId: market.primaryLocaleId,
      localePublished,
      hreflangTag: locale?.bcp47 ?? market.primaryLocaleId,
      langAttribute: locale?.bcp47 ?? market.primaryLocaleId,
      dirAttribute: locale?.direction ?? "ltr",
      sitemapEligible: market.publishStatus === "published" && market.canonicalIndexed && localePublished,
      gscStatus: "unavailable_read_only",
      migrationBlocked: Boolean(
        market.proposedUrlPrefix && market.proposedUrlPrefix !== market.urlPrefix,
      ),
      notes,
    };
  });

  return {
    checkedAt,
    gscWritesAllowed: false,
    canonicalMigrationAllowed: false,
    rows,
    proposedMigrations,
  };
}
