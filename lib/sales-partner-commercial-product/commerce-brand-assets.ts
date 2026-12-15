/**
 * Local commerce brand marks for Sales Partner Tracking / Integration Center.
 * Paths only — never hotlink. Canonical registry: lib/commerce-integration-center/registry.ts
 * See public/branding/commerce-integrations/README.md.
 */

import {
  CIC_PROVIDER_IDS,
  getCicProvider,
  type CicProviderId,
} from "@/lib/commerce-integration-center";

export type CommerceIntegrationBrandId =
  | "shopify"
  | "woocommerce"
  | "wordpress"
  | "other_store";

/** Legacy four-card paths (kept for older Tracking surfaces). */
export const COMMERCE_INTEGRATION_BRAND_SRC: Record<
  CommerceIntegrationBrandId,
  string
> = {
  shopify: "/branding/commerce-integrations/shopify-mark.svg",
  woocommerce: "/branding/commerce-integrations/woocommerce-mark.svg",
  wordpress: "/branding/commerce-integrations/wordpress-mark.png",
  other_store: "/branding/commerce-integrations/other-store-mark.svg",
};

/** Resolve logo path from the shared CIC provider registry. */
export function resolveCicProviderLogoSrc(
  providerId: CicProviderId,
): string | null {
  return getCicProvider(providerId)?.brand.src ?? null;
}

/** All registered providers with a local presentation or official mark. */
export function listCicProviderLogoPaths(): Record<CicProviderId, string | null> {
  const out = {} as Record<CicProviderId, string | null>;
  for (const id of CIC_PROVIDER_IDS) {
    out[id] = resolveCicProviderLogoSrc(id);
  }
  return out;
}

/** Documented ASSET_GAP outcomes for RESULT matrix (not customer-facing). */
export const COMMERCE_BRAND_ASSET_GAP = {
  shopify: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker:
      "Shopify brand assets require express written authorization (shopify.com/brand-assets).",
  },
  woocommerce: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker:
      "WooCommerce logos may not be used without a trademark license (woocommerce.com/trademark-guidelines).",
  },
  wordpress: {
    status: "OFFICIAL_INSTALLED" as const,
    source: "https://s.w.org/style/images/about/WordPress-logotype-standard.png",
    terms: "https://wordpress.org/about/logos/",
  },
  bigcommerce: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker: "Official BigCommerce brand kit pending owner clearance.",
  },
  magento: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker: "Official Adobe Commerce brand kit pending owner clearance.",
  },
  wix: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker: "Official Wix brand kit pending owner clearance.",
  },
  squarespace: {
    status: "TEMPORARY_FALLBACK" as const,
    blocker: "Official Squarespace brand kit pending owner clearance.",
  },
  other_store: {
    status: "AIPIFY_ICON" as const,
    note: "Purple cart — not a third-party trademark.",
  },
} as const;

export type StoreTrackingCardId =
  | "shopify"
  | "woocommerce"
  | "wordpress"
  | "other_store";

export type StoreTrackingCardModel = {
  id: StoreTrackingCardId;
  brandId: CommerceIntegrationBrandId;
  ctaKind: "connect" | "setup";
  operational: boolean;
  prepared: boolean;
};

/**
 * Four equal Tracking cards (D02). WordPress is site tracking only —
 * not a purchase verifier by itself.
 */
export function listStoreTrackingCards(): StoreTrackingCardModel[] {
  return [
    {
      id: "shopify",
      brandId: "shopify",
      ctaKind: "connect",
      operational: false,
      prepared: true,
    },
    {
      id: "woocommerce",
      brandId: "woocommerce",
      ctaKind: "connect",
      operational: false,
      prepared: true,
    },
    {
      id: "wordpress",
      brandId: "wordpress",
      ctaKind: "setup",
      operational: false,
      prepared: true,
    },
    {
      id: "other_store",
      brandId: "other_store",
      ctaKind: "setup",
      operational: false,
      prepared: true,
    },
  ];
}
