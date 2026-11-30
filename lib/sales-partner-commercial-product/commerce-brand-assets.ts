/**
 * Local commerce brand marks for Sales Partner Tracking cards.
 * Paths only — never hotlink. See public/branding/commerce-integrations/README.md.
 */

export type CommerceIntegrationBrandId =
  | "shopify"
  | "woocommerce"
  | "wordpress"
  | "other_store";

export const COMMERCE_INTEGRATION_BRAND_SRC: Record<CommerceIntegrationBrandId, string> = {
  /** Temporary fallback — official Shopify brand kit requires written authorization. */
  shopify: "/branding/commerce-integrations/shopify-mark.svg",
  /** Temporary fallback — Woo logos require Automattic trademark license. */
  woocommerce: "/branding/commerce-integrations/woocommerce-mark.svg",
  /** Official WordPress logotype from wordpress.org/about/logos (local PNG). */
  wordpress: "/branding/commerce-integrations/wordpress-mark.png",
  other_store: "/branding/commerce-integrations/other-store-mark.svg",
};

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
  /** Connect CTA vs setup CTA. */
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
