import assert from "node:assert/strict";
import {
  GLOBAL_ANALYTICS_CANONICAL_GA4_MEASUREMENT_ID,
  buildGlobalAnalyticsBundle,
} from "./bundle";
import {
  GLOBAL_ANALYTICS_DEFINITION_VERSION,
  buildGlobalAnalyticsMetric,
  formatGlobalAnalyticsMetricValue,
  toGlobalAnalyticsMetricState,
} from "./contract";
import { buildGlobalKompisUsageSlice } from "./kompis-usage";
import { listGlobalAnalyticsReuseContracts } from "./source-registry";
import { buildPlatformAnalyticsOverview } from "@/lib/platform-analytics/overview";
import { parseAnalyticsPeriod } from "@/lib/platform-analytics/period";
import { CUSTOMER_IDENTITY_PROFILE_CONTRACT } from "@/lib/customer-identity-profile/source-map";
import { PLATFORM_FINANCE_METRICS_DEFINITION_VERSION } from "@/lib/platform-portal/finance-metrics-contract";
import { PRODUCT_ANALYTICS_EVENTS } from "@/lib/product-analytics/events";

assert.equal(toGlobalAnalyticsMetricState(true, 0), "verified_zero");
assert.equal(toGlobalAnalyticsMetricState(true, 12), "value");
assert.equal(toGlobalAnalyticsMetricState(false, 12), "unavailable");
assert.equal(toGlobalAnalyticsMetricState(true, null), "unavailable");

const zero = buildGlobalAnalyticsMetric({
  id: "t_zero",
  available: true,
  value: 0,
  sourceContract: "test",
});
assert.equal(zero.state, "verified_zero");
assert.equal(formatGlobalAnalyticsMetricValue(zero, "N/A"), "0");

const missing = buildGlobalAnalyticsMetric({
  id: "t_missing",
  available: false,
  value: null,
  sourceContract: "test",
  unavailableReason: "gone",
});
assert.equal(missing.state, "unavailable");
assert.equal(formatGlobalAnalyticsMetricValue(missing, "Not available"), "Not available");

const kompis = buildGlobalKompisUsageSlice();
assert.equal(kompis.sessions.state, "unavailable");
assert.equal(kompis.navigationActions.state, "unavailable");
assert.ok(kompis.knowledgeCenterHref.includes("knowledge"));

const withCore = buildGlobalKompisUsageSlice({
  corePayloadPresent: true,
  sessions: 0,
  navigationActions: 3,
  faqViews: 1,
  knowledgeArticleViews: 0,
});
assert.equal(withCore.sessions.state, "verified_zero");
assert.equal(withCore.navigationActions.state, "value");
assert.equal(withCore.knowledgeArticleViews.state, "verified_zero");

const overview = buildPlatformAnalyticsOverview({
  metrics: {
    customers: { total: 0, active: 2, trial: 0, cancelled: 0 },
    revenue: { mrr: 0, arr: 0, outstanding_invoice_amount: 0 },
    growth: { new_customers_30d: 0, most_used_modules: [] },
    installations: { total: 1, active: 1 },
  },
  cspOverview: null,
  measurementIdConfigured: true,
  period: parseAnalyticsPeriod("30d"),
});

const bundle = buildGlobalAnalyticsBundle({
  overview,
  measurementIdConfigured: true,
});

assert.equal(bundle.definitionVersion, GLOBAL_ANALYTICS_DEFINITION_VERSION);
assert.equal(bundle.sqlRequired, false);
assert.equal(bundle.reuse.financeMetricsVersion, PLATFORM_FINANCE_METRICS_DEFINITION_VERSION);
assert.equal(bundle.reuse.identityProfileVersion, CUSTOMER_IDENTITY_PROFILE_CONTRACT);
assert.equal(bundle.reuse.canonicalGa4MeasurementId, GLOBAL_ANALYTICS_CANONICAL_GA4_MEASUREMENT_ID);
assert.equal(bundle.platformMetrics.customersTotal.state, "verified_zero");
assert.equal(bundle.platformMetrics.activeAppCustomers.state, "value");
assert.equal(bundle.kompisUsage.sessions.state, "unavailable");
assert.ok(bundle.sources.length >= 6);

const reuse = listGlobalAnalyticsReuseContracts();
assert.ok(reuse.some((r) => r.contractId === PLATFORM_FINANCE_METRICS_DEFINITION_VERSION));
assert.ok(reuse.some((r) => r.contractId === CUSTOMER_IDENTITY_PROFILE_CONTRACT));

for (const name of [
  "kompis_session_start",
  "kompis_navigation_action",
  "kompis_faq_view",
  "knowledge_article_view",
] as const) {
  assert.ok((PRODUCT_ANALYTICS_EVENTS as readonly string[]).includes(name), name);
}

console.log("ok global-analytics.test.ts");
