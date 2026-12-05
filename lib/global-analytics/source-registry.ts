/**
 * Cross-agent reuse registry for Global Analytics Master V1.
 * Other agents must import these contracts — do not duplicate metric math.
 */

import { CUSTOMER_IDENTITY_PROFILE_CONTRACT } from "@/lib/customer-identity-profile/source-map";
import { PLATFORM_FINANCE_METRICS_DEFINITION_VERSION } from "@/lib/platform-portal/finance-metrics-contract";
import {
  GLOBAL_ANALYTICS_DEFINITION_VERSION,
  type GlobalAnalyticsSourceEntry,
} from "./contract";

export const GLOBAL_ANALYTICS_SOURCE_REGISTRY: readonly GlobalAnalyticsSourceEntry[] = [
  {
    id: "platform_analytics_overview",
    kind: "platform_metrics_rpc",
    contractId: "get_platform_metrics",
    modulePath: "lib/platform-analytics/overview.ts",
    reuseNote:
      "Customer, installation, MRR/ARR proxy, and growth aggregates for Platform Admin. Prefer buildPlatformAnalyticsOverview().",
    sqlRequired: false,
  },
  {
    id: "finance_metrics",
    kind: "finance_metrics_contract",
    contractId: PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
    modulePath: "lib/platform-portal/finance-metrics-contract.ts",
    reuseNote:
      "Authoritative MRR/ARR / cash vs accounting. Finance Center and Platform Dashboard must share this contract — never recompute MRR in panels.",
    sqlRequired: false,
  },
  {
    id: "customer_identity",
    kind: "customer_identity_profile",
    contractId: CUSTOMER_IDENTITY_PROFILE_CONTRACT,
    modulePath: "lib/customer-identity-profile/source-map.ts",
    reuseNote:
      "Customer and company identity fields for join keys and attribution. Analytics may reference identity contracts; never invent parallel registries.",
    sqlRequired: false,
  },
  {
    id: "csp_sales_partners",
    kind: "csp_overview",
    contractId: "csp_get_platform_overview",
    modulePath: "lib/platform-analytics/sales-partners.ts",
    reuseNote: "Growth Partner / seller aggregates. Read-only CSP overview RPC.",
    sqlRequired: false,
  },
  {
    id: "ga4_product_analytics",
    kind: "ga4_measurement",
    contractId: "NEXT_PUBLIC_GA_MEASUREMENT_ID",
    modulePath: "lib/product-analytics/",
    reuseNote:
      "Consent-gated GA4 events (canonical property G-8RWDW82MTE). Traffic detail stays in Google Analytics; Data API import needs a separate owner YES.",
    sqlRequired: false,
  },
  {
    id: "knowledge_evolution_analytics",
    kind: "knowledge_evolution",
    contractId: "get_knowledge_evolution_center",
    modulePath: "lib/platform-knowledge-evolution/",
    reuseNote:
      "Knowledge engagement (most viewed, ratings) lives in Knowledge Evolution Center. Global Analytics links — does not duplicate or invent article content metrics.",
    sqlRequired: false,
  },
  {
    id: "kompis_usage_events",
    kind: "kompis_usage_events",
    contractId: "product_analytics_kompis_events_v1",
    modulePath: "lib/product-analytics/events.ts",
    reuseNote:
      "Kompis navigation / FAQ / session events are taxonomy-ready. Platform aggregates remain unavailable until a Core usage RPC or GA4 Data API YES lands.",
    sqlRequired: false,
  },
  {
    id: "global_analytics_bundle",
    kind: "product_analytics_events",
    contractId: GLOBAL_ANALYTICS_DEFINITION_VERSION,
    modulePath: "lib/global-analytics/",
    reuseNote:
      "Typed Global Analytics bundle for Platform overview. Consumers must respect metric states (value / verified_zero / unavailable).",
    sqlRequired: false,
  },
] as const;

export function listGlobalAnalyticsReuseContracts(): readonly {
  id: string;
  contractId: string;
  modulePath: string;
}[] {
  return GLOBAL_ANALYTICS_SOURCE_REGISTRY.map(({ id, contractId, modulePath }) => ({
    id,
    contractId,
    modulePath,
  }));
}
