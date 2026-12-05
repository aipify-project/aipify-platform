/**
 * International SEO inventory — existing canonicals, redirects, hreflang honesty.
 * CANONICAL_MIGRATION=NO.
 */

import { CURRENT_PUBLIC_SITEMAP_PATHS } from "./gsc-readiness";
import { listProposedUrlPrefixMigrations, getGlobalMarketDefinitions } from "./market-registry";
import { resolvePublicLocalePathSegment } from "./public-routing";

export type PublicSeoInventory = {
  inventoriedAt: string;
  baseHost: "https://aipify.ai";
  sitemapPaths: readonly string[];
  localePrefixedPublicRoutesLive: false;
  notes: string[];
  markets: Array<{
    marketId: string;
    liveUrlPrefix: string;
    proposedUrlPrefix: string | null;
    hreflang: string;
    migrationBlocked: boolean;
  }>;
  proposedMigrations: Array<{ marketId: string; current: string; proposed: string }>;
  sampleResolutions: Array<{ path: string; ok: boolean; reason?: string }>;
  hreflangPolicy: string;
};

export function buildPublicSeoInventory(): PublicSeoInventory {
  const markets = getGlobalMarketDefinitions().map((m) => ({
    marketId: m.id,
    liveUrlPrefix: m.urlPrefix,
    proposedUrlPrefix: m.proposedUrlPrefix,
    hreflang: m.primaryLocaleId === "no" ? "nb-NO" : m.primaryLocaleId,
    migrationBlocked: Boolean(m.proposedUrlPrefix && m.proposedUrlPrefix !== m.urlPrefix),
  }));

  const samplePaths = ["/no", "/da", "/dk", "/sv", "/api/health", "/en/pricing"];
  return {
    inventoriedAt: new Date().toISOString(),
    baseHost: "https://aipify.ai",
    sitemapPaths: CURRENT_PUBLIC_SITEMAP_PATHS,
    localePrefixedPublicRoutesLive: false,
    notes: [
      "app/sitemap.ts currently emits host-root paths without /no|/da|/en prefixes.",
      "Public Customer Journey V11/V12 forbids false same-URL reciprocal hreflang.",
      "Dynamic resolver is ready (lib/global-language-center/public-routing.ts) but must not cut over indexed URLs without owner migration YES.",
      "Proposed /dk|/se|/ua remain offline (fail closed).",
    ],
    markets,
    proposedMigrations: listProposedUrlPrefixMigrations(),
    sampleResolutions: samplePaths.map((path) => {
      const r = resolvePublicLocalePathSegment(path);
      return { path, ok: r.ok, reason: r.reason };
    }),
    hreflangPolicy:
      "Emit reciprocal hreflang only for published, indexable 200 URLs with distinct canonicals; never point every language at one English URL.",
  };
}
