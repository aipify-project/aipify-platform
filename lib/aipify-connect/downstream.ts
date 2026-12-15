/**
 * Downstream integration requirements for later packages.
 * Documentation + readiness only — no adapters started in PKG-1.
 */

import type { ConnectProviderId } from "./types";

export type ConnectDownstreamReadiness =
  | "reuse_phase_b_live_path"
  | "contracts_ready_adapter_pending"
  | "external_billing_blocker"
  | "clarification_required";

export type ConnectDownstreamRequirement = {
  providerId: ConnectProviderId | "knowledge_discovery";
  readiness: ConnectDownstreamReadiness;
  upstreamInterfaces: readonly string[];
  blockers: readonly string[];
  nextPackage: string;
  ownership: "APP+Core" | "Core" | "Platform+Core";
};

export const CONNECT_DOWNSTREAM_REQUIREMENTS: readonly ConnectDownstreamRequirement[] = [
  {
    providerId: "shopify",
    readiness: "reuse_phase_b_live_path",
    upstreamInterfaces: [
      "admitConnectProviderEvent",
      "advanceConnectSyncCheckpoint",
      "lib/commerce-integration-center/adapters/shopify*",
      "secret-stream vault RPCs",
    ],
    blockers: ["LIVE capability verified[] empty until PKG-2 evidence"],
    nextPackage: "PKG-2 Shopify + WooCommerce Connect LIVE Completion",
    ownership: "APP+Core",
  },
  {
    providerId: "woocommerce",
    readiness: "reuse_phase_b_live_path",
    upstreamInterfaces: [
      "admitConnectProviderEvent",
      "advanceConnectSyncCheckpoint",
      "lib/commerce-integration-center/adapters/woocommerce*",
    ],
    blockers: ["LIVE capability verified[] empty until PKG-2 evidence"],
    nextPackage: "PKG-2 Shopify + WooCommerce Connect LIVE Completion",
    ownership: "APP+Core",
  },
  {
    providerId: "api_webhooks",
    readiness: "contracts_ready_adapter_pending",
    upstreamInterfaces: ["admitConnectProviderEvent", "verifyHmacSha256Hex", "gateConnectJobExecution"],
    blockers: ["HMAC + replay durable store requires SQL YES"],
    nextPackage: "PKG-3 Universal API / Webhooks + Tracking Envelope",
    ownership: "Core",
  },
  {
    providerId: "universal_tracking",
    readiness: "contracts_ready_adapter_pending",
    upstreamInterfaces: [
      "connectTrackingConsentAllows",
      "lib/aipify-product-attribution",
      "lib/growth-partner-attribution",
      "attribution-policy",
    ],
    blockers: ["Consent fail-closed; adapter pending"],
    nextPackage: "PKG-3 Universal API / Webhooks + Tracking Envelope",
    ownership: "Core",
  },
  {
    providerId: "wix",
    readiness: "contracts_ready_adapter_pending",
    upstreamInterfaces: [
      "admitConnectProviderEvent",
      "lib/aipify-connect/wix-billing",
      "lib/commerce-integration-center/adapters/wix",
      "secret-stream vault RPCs",
    ],
    blockers: [
      "Case 3000519850 rules clarified — live credentials / webhooks / marketplace YES still required",
      "Wix-acquired paid app features must use Wix Checkout (no Stripe bypass)",
    ],
    nextPackage: "PKG-4 Wix Connect Billing live activation (owner YES)",
    ownership: "Platform+Core",
  },
  {
    providerId: "bigcommerce",
    readiness: "contracts_ready_adapter_pending",
    upstreamInterfaces: ["Connect contracts", "CIC pending adapter"],
    blockers: ["External app registration UNKNOWN"],
    nextPackage: "PKG-5 Remaining storefront adapters",
    ownership: "Core",
  },
  {
    providerId: "squarespace",
    readiness: "clarification_required",
    upstreamInterfaces: ["Connect contracts", "CIC pending adapter"],
    blockers: ["Commerce API plan/region clarification"],
    nextPackage: "PKG-5 Remaining storefront adapters",
    ownership: "Core",
  },
  {
    providerId: "magento",
    readiness: "clarification_required",
    upstreamInterfaces: ["Connect contracts", "CIC pending adapter"],
    blockers: ["Edition/hosting auth clarification"],
    nextPackage: "PKG-5 Remaining storefront adapters",
    ownership: "Core",
  },
  {
    providerId: "knowledge_discovery",
    readiness: "contracts_ready_adapter_pending",
    upstreamInterfaces: [
      "Website Kompis FAQ/knowledge",
      "Business DNA approved sources",
      "Install discovery",
      "CONNECT_IMPORTED_CONTENT_BOUNDARY",
    ],
    blockers: [
      "Website Kompis public chain FROZEN — no silent edits",
      "No continuous crawl worker in PKG-1",
    ],
    nextPackage: "Later knowledge freshness package (owner sequenced)",
    ownership: "APP+Core",
  },
] as const;

/** @deprecated Prefer import from `./wix-billing` — re-exported for compatibility. */
export { WIX_BILLING_APPROVAL } from "./wix-billing";
