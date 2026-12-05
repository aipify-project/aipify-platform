/**
 * Typed Global Analytics read bundle — single contract for Platform overview consumers.
 */

import { CUSTOMER_IDENTITY_PROFILE_CONTRACT } from "@/lib/customer-identity-profile/source-map";
import { PLATFORM_FINANCE_METRICS_DEFINITION_VERSION } from "@/lib/platform-portal/finance-metrics-contract";
import type { PlatformAnalyticsOverview } from "@/lib/platform-analytics/overview";
import {
  GLOBAL_ANALYTICS_DEFINITION_VERSION,
  buildGlobalAnalyticsMetric,
  type GlobalAnalyticsMetric,
} from "./contract";
import { buildGlobalKompisUsageSlice, type GlobalKompisUsageSlice } from "./kompis-usage";
import { GLOBAL_ANALYTICS_SOURCE_REGISTRY } from "./source-registry";

export type GlobalAnalyticsReuseSummary = {
  financeMetricsVersion: string;
  identityProfileVersion: string;
  ga4MeasurementConfigured: boolean;
  canonicalGa4MeasurementId: string;
  sourceCount: number;
};

export type GlobalAnalyticsBundle = {
  definitionVersion: typeof GLOBAL_ANALYTICS_DEFINITION_VERSION;
  generatedAt: string;
  periodKey: string;
  privacyNote: string;
  reuse: GlobalAnalyticsReuseSummary;
  platformMetrics: {
    customersTotal: GlobalAnalyticsMetric;
    activeAppCustomers: GlobalAnalyticsMetric;
    revenueMrr: GlobalAnalyticsMetric;
    activeSubscriptions: GlobalAnalyticsMetric;
  };
  kompisUsage: GlobalKompisUsageSlice;
  sources: typeof GLOBAL_ANALYTICS_SOURCE_REGISTRY;
  /** Explicit: no SQL YES required for this Master V1 code path. */
  sqlRequired: false;
};

/** Canonical GA4 property for Aipify product analytics (tests + docs). Runtime still uses env. */
export const GLOBAL_ANALYTICS_CANONICAL_GA4_MEASUREMENT_ID = "G-8RWDW82MTE" as const;

export function buildGlobalAnalyticsBundle(input: {
  overview: PlatformAnalyticsOverview;
  measurementIdConfigured: boolean;
  generatedAt?: string;
}): GlobalAnalyticsBundle {
  const { overview } = input;
  const m = overview.metrics;

  return {
    definitionVersion: GLOBAL_ANALYTICS_DEFINITION_VERSION,
    generatedAt: input.generatedAt ?? overview.generatedAt,
    periodKey: overview.periodKey,
    privacyNote: overview.privacyNote,
    reuse: {
      financeMetricsVersion: PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
      identityProfileVersion: CUSTOMER_IDENTITY_PROFILE_CONTRACT,
      ga4MeasurementConfigured: input.measurementIdConfigured,
      canonicalGa4MeasurementId: GLOBAL_ANALYTICS_CANONICAL_GA4_MEASUREMENT_ID,
      sourceCount: GLOBAL_ANALYTICS_SOURCE_REGISTRY.length,
    },
    platformMetrics: {
      customersTotal: buildGlobalAnalyticsMetric({
        id: m.customersTotal.id,
        available: m.customersTotal.available,
        value: m.customersTotal.value,
        sourceContract: "get_platform_metrics",
        definitionId: m.customersTotal.definitionId,
      }),
      activeAppCustomers: buildGlobalAnalyticsMetric({
        id: m.activeAppCustomers.id,
        available: m.activeAppCustomers.available,
        value: m.activeAppCustomers.value,
        sourceContract: "get_platform_metrics",
        definitionId: m.activeAppCustomers.definitionId,
      }),
      revenueMrr: buildGlobalAnalyticsMetric({
        id: m.revenueMrr.id,
        available: m.revenueMrr.available,
        value: m.revenueMrr.value,
        sourceContract: PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
        unavailableReason: m.revenueMrr.available
          ? null
          : "MRR unavailable from Core metrics. Prefer finance_metrics contract when Finance Center is loaded.",
        definitionId: m.revenueMrr.definitionId,
      }),
      activeSubscriptions: buildGlobalAnalyticsMetric({
        id: m.activeSubscriptions.id,
        available: m.activeSubscriptions.available,
        value: m.activeSubscriptions.value,
        sourceContract: "get_platform_metrics",
        unavailableReason:
          "Active subscription counts remain unavailable until Platform Analytics metrics enrichment SQL is applied under a separate owner YES.",
        definitionId: m.activeSubscriptions.definitionId,
      }),
    },
    kompisUsage: buildGlobalKompisUsageSlice(),
    sources: GLOBAL_ANALYTICS_SOURCE_REGISTRY,
    sqlRequired: false,
  };
}
