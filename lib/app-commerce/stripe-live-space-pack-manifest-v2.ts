/**
 * FAQ / Product Space Pack owner price baseline (Finance Master).
 * LIVE price IDs verified 2026-12-16 via Stripe RO retrieve (lookup_key + amount match).
 * Core/checkout offer bind still requires YES_PRODUCTION_SPACE_PACK_LIVE_BIND — never invent IDs.
 */

export type StripeLiveSpacePackManifestRow = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: "month" | "year";
  currency: "NOK";
  unitAmountMinor: number;
  stripePriceId: string;
  stripeProductId: string;
  lookupKey: string;
};

export const STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2: readonly StripeLiveSpacePackManifestRow[] = [
  {
    manifestKey: "faq_space_pack_month",
    displayProduct: "FAQ Space Pack",
    capacityLabel: "+3,000 canonical FAQ entries",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 14900,
    stripePriceId: "price_1UklBaJYPkrdM68VF1CsitOu",
    stripeProductId: "prod_VmJpe46s9atZrI",
    lookupKey: "faq_space_pack_month",
  },
  {
    manifestKey: "faq_space_pack_year",
    displayProduct: "FAQ Space Pack",
    capacityLabel: "+3,000 canonical FAQ entries",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 149000,
    stripePriceId: "price_1UklDcJYPkrdM68VlhcuTnOc",
    stripeProductId: "prod_VmJpe46s9atZrI",
    lookupKey: "faq_space_pack_year",
  },
  {
    manifestKey: "product_space_pack_month",
    displayProduct: "Product Space Pack",
    capacityLabel: "+50 active sellable parent products",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 19900,
    stripePriceId: "price_1UklGWJYPkrdM68VqcsM1NUt",
    stripeProductId: "prod_VmJu0hOCmFeoUD",
    lookupKey: "product_space_pack_month",
  },
  {
    manifestKey: "product_space_pack_year",
    displayProduct: "Product Space Pack",
    capacityLabel: "+50 active sellable parent products",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 199000,
    stripePriceId: "price_1UklGyJYPkrdM68V65wuH8Fl",
    stripeProductId: "prod_VmJu0hOCmFeoUD",
    lookupKey: "product_space_pack_year",
  },
] as const;