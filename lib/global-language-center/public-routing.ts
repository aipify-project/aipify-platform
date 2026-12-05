/**
 * Dynamic public locale/market path helpers.
 * Does not invent new page files per language. Preserves current canonical prefixes.
 */

import { resolveMarketByUrlPrefix, type MarketRegistryOptions } from "./market-registry";
import { resolveGlobalLocaleDefinition, type LocaleRegistryOptions } from "./locale-registry";

const RESERVED_ROOT_SEGMENTS = new Set([
  "api",
  "app",
  "platform",
  "super",
  "partners",
  "auth",
  "login",
  "signup",
  "checkout",
  "embed",
  "widget",
  "install",
  "staging",
  "preview",
  "_next",
  "flags",
]);

export type PublicPathResolution = {
  ok: boolean;
  segment: string | null;
  marketId: string | null;
  localeId: string | null;
  reserved: boolean;
  reason?: string;
};

export function isReservedPublicRootSegment(segment: string): boolean {
  return RESERVED_ROOT_SEGMENTS.has(segment.toLowerCase());
}

/**
 * Resolve a leading path segment against the published market registry.
 * Unknown / deactivated prefixes fail closed (caller should not soft-404 as English 200).
 */
export function resolvePublicLocalePathSegment(
  pathname: string,
  options?: { localeOptions?: LocaleRegistryOptions; marketOptions?: MarketRegistryOptions },
): PublicPathResolution {
  const clean = pathname.split("?")[0] ?? "/";
  const segment = clean.replace(/^\//, "").split("/")[0]?.toLowerCase() ?? "";
  if (!segment) {
    return {
      ok: true,
      segment: null,
      marketId: null,
      localeId: null,
      reserved: false,
      reason: "root_path",
    };
  }
  if (isReservedPublicRootSegment(segment)) {
    return {
      ok: false,
      segment,
      marketId: null,
      localeId: null,
      reserved: true,
      reason: "reserved_path",
    };
  }

  const market = resolveMarketByUrlPrefix(segment, options?.marketOptions);
  if (!market || market.publishStatus !== "published") {
    return {
      ok: false,
      segment,
      marketId: null,
      localeId: null,
      reserved: false,
      reason: "unknown_or_unpublished_market",
    };
  }

  if (market.proposedUrlPrefix === segment && market.urlPrefix !== segment) {
    return {
      ok: false,
      segment,
      marketId: market.id,
      localeId: market.primaryLocaleId,
      reserved: false,
      reason: "proposed_prefix_not_live_requires_owner_yes",
    };
  }

  const locale = resolveGlobalLocaleDefinition(market.primaryLocaleId, options?.localeOptions);
  if (!locale || locale.status !== "published") {
    return {
      ok: false,
      segment,
      marketId: market.id,
      localeId: market.primaryLocaleId,
      reserved: false,
      reason: "locale_not_published",
    };
  }

  return {
    ok: true,
    segment,
    marketId: market.id,
    localeId: locale.id,
    reserved: false,
  };
}

export function buildLocalizedPublicPath(input: {
  urlPrefix: string;
  restPath?: string;
}): string {
  const prefix = input.urlPrefix.replace(/^\/+|\/+$/g, "");
  const rest = (input.restPath ?? "").replace(/^\/+/, "");
  return rest ? `/${prefix}/${rest}` : `/${prefix}`;
}
