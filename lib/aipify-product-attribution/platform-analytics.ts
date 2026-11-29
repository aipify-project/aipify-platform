/**
 * Platform Analytics contract for Product of Aipify attribution.
 * Honest unavailable until click persistence YES — never fake zeros.
 */

import { AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED } from "./constants";
import { summarizeProductOfAipifyCoverage } from "./coverage-map";

export type ProductOfAipifyAnalyticsOverview = {
  available: boolean;
  reason:
    | "persistence_not_activated"
    | "data_api_unavailable"
    | "ready";
  dimensions: {
    productModule: true;
    channel: true;
    placement: true;
    templateKey: true;
  };
  metrics: {
    redirectHits: number | null;
    confirmedVisits: number | null;
    conversions: number | null;
  };
  notes: {
    scannersAreNotHumans: true;
    noPiiInUrls: true;
    ga4Unchanged: true;
  };
  coverage: ReturnType<typeof summarizeProductOfAipifyCoverage>;
};

export function getProductOfAipifyAnalyticsOverview(): ProductOfAipifyAnalyticsOverview {
  const coverage = summarizeProductOfAipifyCoverage();
  if (!AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED) {
    return {
      available: false,
      reason: "persistence_not_activated",
      dimensions: {
        productModule: true,
        channel: true,
        placement: true,
        templateKey: true,
      },
      metrics: {
        redirectHits: null,
        confirmedVisits: null,
        conversions: null,
      },
      notes: {
        scannersAreNotHumans: true,
        noPiiInUrls: true,
        ga4Unchanged: true,
      },
      coverage,
    };
  }

  return {
    available: false,
    reason: "data_api_unavailable",
    dimensions: {
      productModule: true,
      channel: true,
      placement: true,
      templateKey: true,
    },
    metrics: {
      redirectHits: null,
      confirmedVisits: null,
      conversions: null,
    },
    notes: {
      scannersAreNotHumans: true,
      noPiiInUrls: true,
      ga4Unchanged: true,
    },
    coverage,
  };
}
