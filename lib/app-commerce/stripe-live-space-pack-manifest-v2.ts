/**
 * FAQ / Product Space Pack owner price baseline (Finance Master).
 * Stripe IDs pending YES_PRODUCTION_SPACE_PACK_LIVE_BIND — never invent IDs.
 */

export type StripeLiveSpacePackManifestRow = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: "month" | "year";
  currency: "NOK";
  unitAmountMinor: number;
  stripePriceId: string | null;
};

export const STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2: readonly StripeLiveSpacePackManifestRow[] = [
  {
    manifestKey: "faq_space_pack_month",
    displayProduct: "FAQ Space Pack",
    capacityLabel: "+3,000 canonical FAQ entries",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 14900,
    stripePriceId: null,
  },
  {
    manifestKey: "faq_space_pack_year",
    displayProduct: "FAQ Space Pack",
    capacityLabel: "+3,000 canonical FAQ entries",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 149000,
    stripePriceId: null,
  },
  {
    manifestKey: "product_space_pack_month",
    displayProduct: "Product Space Pack",
    capacityLabel: "+50 active sellable parent products",
    interval: "month",
    currency: "NOK",
    unitAmountMinor: 19900,
    stripePriceId: null,
  },
  {
    manifestKey: "product_space_pack_year",
    displayProduct: "Product Space Pack",
    capacityLabel: "+50 active sellable parent products",
    interval: "year",
    currency: "NOK",
    unitAmountMinor: 199000,
    stripePriceId: null,
  },
] as const;