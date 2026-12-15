/**
 * Commerce Integration Center V1 — versioned provider registry (Phase A).
 * Declared capabilities ≠ verified live access. No silent success.
 */

import type {
  CicAdapterContract,
  CicCategoryId,
  CicProviderDefinition,
  CicProviderId,
} from "./types";
import { CIC_PROVIDER_IDS } from "./types";
import { shopifyAdapterContract } from "./adapters/shopify";
import { woocommerceAdapterContract } from "./adapters/woocommerce";

const STORE_CAPS = [
  "products",
  "variants",
  "orders",
  "payments",
  "refunds",
  "webhooks",
] as const;

const PAYMENT_CAPS = ["payments", "refunds", "webhooks", "subscriptions"] as const;

export const CIC_PROVIDER_REGISTRY: readonly CicProviderDefinition[] = [
  {
    id: "shopify",
    registryIndex: 1,
    category: "stores",
    displayName: "Shopify",
    homeUrl: "https://www.shopify.com/",
    docsUrl: "https://shopify.dev/docs",
    authMethod: "oauth2",
    capabilities: {
      declared: STORE_CAPS,
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "primary_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/shopify-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — official Shopify kit requires written authorization.",
    },
    limitations: [
      "Merchant-authorized app flow required before live claims.",
      "UnoNight production checkout must not change without separate approval.",
    ],
    regionsNote: "Global; verify scopes and app review per merchant region.",
  },
  {
    id: "woocommerce",
    registryIndex: 2,
    category: "stores",
    displayName: "WooCommerce",
    homeUrl: "https://woocommerce.com/",
    docsUrl: "https://developer.woocommerce.com/",
    authMethod: "api_key",
    capabilities: {
      declared: STORE_CAPS,
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "primary_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/woocommerce-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — Woo logos require Automattic trademark license.",
    },
    limitations: [
      "WordPress alone is not WooCommerce.",
      "Plugin/extension compatibility must be clarified before operational status.",
    ],
    regionsNote: "Global self-hosted; auth and webhook signing per store.",
  },
  {
    id: "bigcommerce",
    registryIndex: 3,
    category: "stores",
    displayName: "BigCommerce",
    homeUrl: "https://www.bigcommerce.com/",
    docsUrl: "https://developer.bigcommerce.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: STORE_CAPS,
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "established_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/bigcommerce-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — official BigCommerce kit pending clearance.",
    },
    limitations: ["Merchant-authorized adapter pending Phase C implementation."],
    regionsNote: "Verify Commerce API and region availability per merchant.",
  },
  {
    id: "magento",
    registryIndex: 4,
    category: "stores",
    displayName: "Adobe Commerce",
    homeUrl: "https://business.adobe.com/",
    docsUrl: "https://developer.adobe.com/commerce/",
    authMethod: "pending_clarification",
    capabilities: {
      declared: STORE_CAPS,
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "established_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/adobe-commerce-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — official Adobe Commerce kit pending clearance.",
    },
    limitations: [
      "Supported editions/versions and hosting/auth variants pending clarification.",
    ],
    regionsNote: "Edition and hosting dependent.",
  },
  {
    id: "wix",
    registryIndex: 5,
    category: "stores",
    displayName: "Wix",
    homeUrl: "https://www.wix.com/",
    docsUrl: "https://dev.wix.com/docs/",
    authMethod: "oauth2",
    capabilities: {
      declared: ["products", "orders", "payments", "webhooks"],
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "established_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/wix-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — official Wix kit pending clearance.",
    },
    limitations: [
      "Do not assume a general Wix site has Stores/eCommerce scopes.",
      "App review status pending.",
    ],
    regionsNote: "Verify Wix Stores scopes and app review.",
  },
  {
    id: "squarespace",
    registryIndex: 6,
    category: "stores",
    displayName: "Squarespace",
    homeUrl: "https://www.squarespace.com/",
    docsUrl: "https://developers.squarespace.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: ["products", "orders", "payments", "refunds"],
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "established_storefront",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/squarespace-mark.svg",
      categoryIcon: "shopping-bag",
      note: "Local presentation mark — official Squarespace kit pending clearance.",
    },
    limitations: ["Commerce API access, plan, and region must be clarified."],
    regionsNote: "Plan and region dependent.",
  },
  {
    id: "stripe",
    registryIndex: 7,
    category: "payments",
    displayName: "Stripe",
    homeUrl: "https://stripe.com/",
    docsUrl: "https://docs.stripe.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: PAYMENT_CAPS,
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/stripe-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official Stripe kit pending clearance.",
    },
    limitations: [
      "Merchant connection must stay separate from Aipify Group Stripe billing.",
      "Do not assume Connect is required or approved.",
      "No payment initiation or payout as default.",
    ],
    regionsNote: "Merchant region and currency via Stripe account.",
  },
  {
    id: "paypal",
    registryIndex: 8,
    category: "payments",
    displayName: "PayPal",
    homeUrl: "https://www.paypal.com/",
    docsUrl: "https://developer.paypal.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: PAYMENT_CAPS,
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/paypal-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official PayPal kit pending clearance.",
    },
    limitations: [
      "Browser redirect alone is not payment proof.",
      "Sandbox and signature verification required before operational claims.",
    ],
    regionsNote: "Merchant agreement and region dependent.",
  },
  {
    id: "vipps_mobilepay",
    registryIndex: 9,
    category: "payments",
    displayName: "Vipps MobilePay",
    homeUrl: "https://vippsmobilepay.com/",
    docsUrl: "https://developer.vippsmobilepay.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: ["payments", "refunds", "webhooks", "subscriptions"],
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/vipps-mobilepay-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official Vipps MobilePay kit pending clearance.",
    },
    limitations: [
      "Do not claim support in all countries.",
      "Merchant agreement and ePayment/recurring support pending clarification.",
    ],
    regionsNote: "Nordic-focused; verify merchant agreement per market.",
  },
  {
    id: "klarna",
    registryIndex: 10,
    category: "payments",
    displayName: "Klarna",
    homeUrl: "https://www.klarna.com/",
    docsUrl: "https://docs.klarna.com/",
    authMethod: "oauth2",
    capabilities: {
      declared: ["payments", "refunds", "orders", "webhooks"],
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/klarna-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official Klarna kit pending clearance.",
    },
    limitations: [
      "Approved credit is not completed payment — separate capture/settlement.",
    ],
    regionsNote: "Product and region dependent.",
  },
  {
    id: "square",
    registryIndex: 11,
    category: "payments",
    displayName: "Square",
    homeUrl: "https://squareup.com/",
    docsUrl: "https://developer.squareup.com/docs",
    authMethod: "oauth2",
    capabilities: {
      declared: ["products", "orders", "payments", "refunds", "webhooks"],
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/square-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official Square kit pending clearance.",
    },
    limitations: ["Do not assume Norwegian availability."],
    regionsNote: "Region and merchant authorization dependent.",
  },
  {
    id: "mollie",
    registryIndex: 12,
    category: "payments",
    displayName: "Mollie",
    homeUrl: "https://www.mollie.com/",
    docsUrl: "https://docs.mollie.com/",
    authMethod: "api_key",
    capabilities: {
      declared: PAYMENT_CAPS,
      verified: [],
    },
    phaseAStatus: "unavailable",
    launchVisibility: "advanced_dormant",
    launchPriority: "payment_dormant",
    brand: {
      status: "TEMPORARY_FALLBACK",
      src: "/branding/commerce-integrations/mollie-mark.svg",
      categoryIcon: "credit-card",
      note: "Local presentation mark — official Mollie kit pending clearance.",
    },
    limitations: [
      "Verify events via authoritative API when signature is not offered.",
      "Test/live isolation required.",
    ],
    regionsNote: "Primarily EEA; verify merchant access.",
  },
  {
    id: "wordpress",
    registryIndex: 13,
    category: "websites",
    displayName: "WordPress",
    homeUrl: "https://wordpress.org/",
    docsUrl: "https://developer.wordpress.org/",
    authMethod: "merchant_plugin",
    capabilities: {
      declared: ["site_tracking", "leads"],
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "referral_attribution",
    brand: {
      status: "OFFICIAL_INSTALLED",
      src: "/branding/commerce-integrations/wordpress-mark.png",
      categoryIcon: "globe",
      note: "Official WordPress logotype installed locally.",
    },
    limitations: [
      "WordPress alone does not confirm purchases.",
      "Requires a compatible payment or store adapter for commission.",
    ],
    regionsNote: "Global self-hosted / hosted WordPress.",
  },
  {
    id: "api_webhooks",
    registryIndex: 14,
    category: "developer",
    displayName: "API / Webhooks",
    homeUrl: "https://aipify.ai/",
    docsUrl: "https://aipify.ai/",
    authMethod: "hmac_webhook",
    capabilities: {
      declared: ["custom_events", "orders", "payments", "webhooks"],
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "referral_attribution",
    brand: {
      status: "AIPIFY_ICON",
      src: null,
      categoryIcon: "webhook",
      note: "Aipify developer surface — Lucide webhook icon.",
    },
    limitations: [
      "Public clients cannot self-declare a payment as verified.",
      "Signing, replay protection, and idempotency required before live inbox.",
    ],
    regionsNote: "Tenant-scoped; docs route pending public docs approval.",
  },
  {
    id: "universal_tracking",
    registryIndex: 15,
    category: "websites",
    displayName: "Universal Tracking",
    homeUrl: "https://aipify.ai/",
    docsUrl: "https://aipify.ai/",
    authMethod: "first_party_redirect",
    capabilities: {
      declared: ["site_tracking", "leads"],
      verified: [],
    },
    phaseAStatus: "available",
    launchVisibility: "default",
    launchPriority: "referral_attribution",
    brand: {
      status: "AIPIFY_ICON",
      src: "/branding/commerce-integrations/other-store-mark.svg",
      categoryIcon: "link",
      note: "Aipify purple cart mark — not a third-party trademark.",
    },
    limitations: [
      "Clicks alone never earn commission.",
      "Requires an authoritative payment source or verified manual sale process.",
    ],
    regionsNote: "Consent and retention policy dependent.",
  },
] as const;

/** Phase A default: pending. Phase B Shopify/Woo expose supported code paths (live still YES-gated). */
export function buildPhaseAAdapterContract(
  providerId: CicProviderId,
): CicAdapterContract {
  if (providerId === "shopify") return shopifyAdapterContract;
  if (providerId === "woocommerce") return woocommerceAdapterContract;
  return {
    providerId,
    authorize: "pending",
    revoke: "pending",
    health: "pending",
    listProducts: "pending",
    syncProduct: "pending",
    verifyEvent: "pending",
    normalizeEvent: "pending",
    fetchAuthoritativePayment: "pending",
    listOrders: "pending",
  };
}

export function listCicProviders(): readonly CicProviderDefinition[] {
  return CIC_PROVIDER_REGISTRY;
}

export function getCicProvider(
  id: CicProviderId,
): CicProviderDefinition | undefined {
  return CIC_PROVIDER_REGISTRY.find((p) => p.id === id);
}

export function filterCicProviders(opts: {
  category?: CicCategoryId;
  query?: string;
  status?: CicProviderDefinition["phaseAStatus"];
  /** When false (default), hide advanced_dormant payment providers from primary UI. */
  includeAdvancedDormant?: boolean;
}): CicProviderDefinition[] {
  const q = opts.query?.trim().toLowerCase() ?? "";
  const includeDormant =
    opts.includeAdvancedDormant === true || opts.category === "payments";
  return CIC_PROVIDER_REGISTRY.filter((p) => {
    if (!includeDormant && p.launchVisibility === "advanced_dormant") {
      return false;
    }
    if (opts.category && opts.category !== "all" && p.category !== opts.category) {
      return false;
    }
    if (opts.status && p.phaseAStatus !== opts.status) {
      return false;
    }
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });
}

export function assertCicRegistryComplete(): void {
  if (CIC_PROVIDER_REGISTRY.length !== 15) {
    throw new Error(
      `CIC registry must contain exactly 15 providers, got ${CIC_PROVIDER_REGISTRY.length}`,
    );
  }
  const ids = new Set(CIC_PROVIDER_REGISTRY.map((p) => p.id));
  for (const id of CIC_PROVIDER_IDS) {
    if (!ids.has(id)) {
      throw new Error(`CIC registry missing provider: ${id}`);
    }
  }
  const indexes = CIC_PROVIDER_REGISTRY.map((p) => p.registryIndex).sort(
    (a, b) => a - b,
  );
  for (let i = 0; i < 15; i++) {
    if (indexes[i] !== i + 1) {
      throw new Error(`CIC registry index gap at ${i + 1}`);
    }
  }
}
