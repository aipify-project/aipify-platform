/**
 * Commerce Integration Center V1 — shared typed contracts (Phase A).
 * Feature owner: CUSTOMER APP (surface) + Core (registry/adapters).
 * No live provider auth or credentials in Phase A.
 */

export const CIC_PROVIDER_IDS = [
  "shopify",
  "woocommerce",
  "bigcommerce",
  "magento",
  "wix",
  "squarespace",
  "stripe",
  "paypal",
  "vipps_mobilepay",
  "klarna",
  "square",
  "mollie",
  "wordpress",
  "api_webhooks",
  "universal_tracking",
] as const;

export type CicProviderId = (typeof CIC_PROVIDER_IDS)[number];

export const CIC_CATEGORIES = [
  "all",
  "stores",
  "payments",
  "websites",
  "developer",
] as const;

export type CicCategoryId = (typeof CIC_CATEGORIES)[number];

/** Customer-facing connection lifecycle — Connected requires verified auth + capability. */
export const CIC_CONNECTION_STATUSES = [
  "available",
  "not_connected",
  "pending_approval",
  "testing",
  "connected",
  "syncing",
  "needs_attention",
  "disconnected",
  "unavailable",
] as const;

export type CicConnectionStatus = (typeof CIC_CONNECTION_STATUSES)[number];

export type CicCapability =
  | "products"
  | "variants"
  | "orders"
  | "payments"
  | "refunds"
  | "subscriptions"
  | "webhooks"
  | "site_tracking"
  | "leads"
  | "custom_events";

export type CicAuthMethod =
  | "oauth2"
  | "api_key"
  | "hmac_webhook"
  | "merchant_plugin"
  | "first_party_redirect"
  | "pending_clarification";

export type CicBrandAssetStatus =
  | "OFFICIAL_INSTALLED"
  | "TEMPORARY_FALLBACK"
  | "CATEGORY_ICON"
  | "AIPIFY_ICON";

export type CicCategoryIcon =
  | "shopping-bag"
  | "credit-card"
  | "globe"
  | "code-xml"
  | "webhook"
  | "link";

export type CicProviderCapabilities = {
  /** Declared intent for V1 — not proof of live API access. */
  declared: readonly CicCapability[];
  /** Verified against provider docs + sandbox in later phases. */
  verified: readonly CicCapability[];
};

/**
 * Launch visibility (owner 2026-12-05 prioritization).
 * - default: shown in Integration Center primary filters
 * - advanced_dormant: registry retained, hidden from default UI (payment adapters not developed now)
 */
export type CicLaunchVisibility = "default" | "advanced_dormant";

/** Owner launch priority for storefront / attribution focus. */
export type CicLaunchPriority =
  | "primary_storefront"
  | "established_storefront"
  | "referral_attribution"
  | "payment_dormant";

export type CicProviderDefinition = {
  id: CicProviderId;
  /** 1–15 registry order from master work order. */
  registryIndex: number;
  category: Exclude<CicCategoryId, "all">;
  displayName: string;
  docsUrl: string;
  homeUrl: string;
  authMethod: CicAuthMethod;
  capabilities: CicProviderCapabilities;
  /** Phase A default UI status — never claim connected without verified auth. */
  phaseAStatus: CicConnectionStatus;
  launchVisibility: CicLaunchVisibility;
  launchPriority: CicLaunchPriority;
  brand: {
    status: CicBrandAssetStatus;
    /** Local path under public/ when an installed mark exists. */
    src: string | null;
    categoryIcon: CicCategoryIcon;
    note: string;
  };
  /** Honest limitation shown in RESULT / handoffs — not customer copy. */
  limitations: readonly string[];
  regionsNote: string;
};

export type CicAdapterContract = {
  providerId: CicProviderId;
  authorize: "supported" | "unsupported" | "pending";
  revoke: "supported" | "unsupported" | "pending";
  health: "supported" | "unsupported" | "pending";
  listProducts: "supported" | "unsupported" | "pending";
  syncProduct: "supported" | "unsupported" | "pending";
  verifyEvent: "supported" | "unsupported" | "pending";
  normalizeEvent: "supported" | "unsupported" | "pending";
  fetchAuthoritativePayment: "supported" | "unsupported" | "pending";
  listOrders: "supported" | "unsupported" | "pending";
};

export type CicConnectionViewModel = {
  providerId: CicProviderId;
  status: CicConnectionStatus;
  externalAccountLabel: string | null;
  environment: "test" | "live" | null;
  lastSuccessAt: string | null;
  errorClass: string | null;
};
