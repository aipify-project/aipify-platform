/**
 * Global Analytics Master V1 — shared Core analytics read contract.
 * Extends existing Platform Analytics, Finance metrics, identity, and GA4 —
 * does not invent a parallel metrics engine or demo figures.
 *
 * Definition version must stay stable for cross-agent reuse.
 */

export const GLOBAL_ANALYTICS_DEFINITION_VERSION = "global_analytics_v1_20261205" as const;

/**
 * Metric display states for Platform / APP / Finance consumers.
 * - value: Core returned a finite number (including when later formatted)
 * - verified_zero: Core returned an authoritative empty/zero count
 * - unavailable: source missing, failed, or not yet contracted — never invent
 */
export type GlobalAnalyticsMetricState = "value" | "verified_zero" | "unavailable";

export type GlobalAnalyticsMetric = {
  id: string;
  state: GlobalAnalyticsMetricState;
  value: number | null;
  reason: string | null;
  sourceContract: string;
  definitionId?: string;
};

export type GlobalAnalyticsSourceKind =
  | "platform_metrics_rpc"
  | "finance_metrics_contract"
  | "customer_identity_profile"
  | "csp_overview"
  | "ga4_measurement"
  | "knowledge_evolution"
  | "kompis_usage_events"
  | "product_analytics_events";

export type GlobalAnalyticsSourceEntry = {
  id: string;
  kind: GlobalAnalyticsSourceKind;
  contractId: string;
  modulePath: string;
  reuseNote: string;
  sqlRequired: boolean;
};

export function toGlobalAnalyticsMetricState(
  available: boolean,
  value: number | null | undefined,
): GlobalAnalyticsMetricState {
  if (!available || value == null || !Number.isFinite(value)) return "unavailable";
  if (value === 0) return "verified_zero";
  return "value";
}

export function buildGlobalAnalyticsMetric(input: {
  id: string;
  available: boolean;
  value: number | null | undefined;
  sourceContract: string;
  unavailableReason?: string | null;
  definitionId?: string;
}): GlobalAnalyticsMetric {
  const state = toGlobalAnalyticsMetricState(input.available, input.value);
  return {
    id: input.id,
    state,
    value: state === "unavailable" ? null : Number(input.value),
    reason: state === "unavailable" ? input.unavailableReason ?? "Source unavailable from Core." : null,
    sourceContract: input.sourceContract,
    definitionId: input.definitionId,
  };
}

/** Display helper — verified zero shows 0; unavailable never shows a fabricated number. */
export function formatGlobalAnalyticsMetricValue(
  metric: GlobalAnalyticsMetric,
  unavailableLabel: string,
  locale?: string,
): string {
  if (metric.state === "unavailable" || metric.value == null) return unavailableLabel;
  return new Intl.NumberFormat(locale).format(metric.value);
}
