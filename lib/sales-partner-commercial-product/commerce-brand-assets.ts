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
  shopify: "/branding/commerce-integrations/shopify-mark.svg",
  woocommerce: "/branding/commerce-integrations/woocommerce-mark.svg",
  wordpress: "/branding/commerce-integrations/wordpress-mark.svg",
  other_store: "/branding/commerce-integrations/other-store-mark.svg",
};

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
