/**
 * First-party attribution click endpoint contract.
 * Persistence and analytics remain fail-closed until a separate YES.
 */

import { AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED } from "./constants";
import { isFixedProductOfAipifyDestination } from "./url";

export type ProductOfAipifyClickResult =
  | {
      ok: true;
      redirectTo: string;
      persistence: "skipped_not_activated" | "recorded_aggregate";
      note: string;
    }
  | {
      ok: false;
      reason: "unsafe_destination" | "missing_destination";
    };

/**
 * Resolve a click: always redirect to the fixed destination when valid.
 * Never blocks navigation on analytics failure; never accepts arbitrary redirects.
 */
export function resolveProductOfAipifyClick(destinationHref: string): ProductOfAipifyClickResult {
  const href = destinationHref.trim();
  if (!href) return { ok: false, reason: "missing_destination" };
  if (!isFixedProductOfAipifyDestination(href)) {
    return { ok: false, reason: "unsafe_destination" };
  }
  return {
    ok: true,
    redirectTo: href,
    persistence: AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED
      ? "recorded_aggregate"
      : "skipped_not_activated",
    note: AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED
      ? "Aggregate click recorded without PII."
      : "Redirect allowed; click persistence not activated (no false analytics).",
  };
}

export type ProductOfAipifyAnalyticsOverview = {
  available: false;
  reason: "persistence_not_activated" | "data_api_unavailable";
  privacyNote: string;
};

export function getProductOfAipifyAnalyticsOverview(): ProductOfAipifyAnalyticsOverview {
  return {
    available: false,
    reason: AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED
      ? "data_api_unavailable"
      : "persistence_not_activated",
    privacyNote:
      "Attribution clicks are aggregate-only. No recipient, tenant, or email identifiers are stored in URLs or analytics payloads.",
  };
}
