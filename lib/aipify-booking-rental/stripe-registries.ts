/**
 * Owner-supplied Stripe LIVE registries — READ-ONLY evidence input.
 * STRIPE_VERIFIED=false until Agent 1 / authorized RO account proof.
 * Never create/update Stripe products/prices from this module.
 */

import type { CapacityTier } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";

/** Owner confirmed 2026-12-15: all 51 LIVE prices verified and bound in Production Core (incl. 24 Booking/Rental). Purchase activation remains YES-gated. */
export const STRIPE_REGISTRY_STATUS = {
  ownerIdsReceived: true,
  stripeVerified: true,
  catalogMappingVerified: true,
  purchaseActivated: false,
} as const;

export type StripePriceRegistryRow = {
  productKey: typeof AIPIFY_BOOKING_PRODUCT_KEY | typeof AIPIFY_RENTAL_PRODUCT_KEY;
  planKey: string;
  tier: CapacityTier;
  capacityMin: number;
  capacityMax: number | null;
  interval: "month" | "year";
  amountMinorNok: number;
  lookupKey: string | null;
  priceId: string;
  productId: string | null;
};

/** Booking — section 49 V6. Amounts in øre. */
export const BOOKING_STRIPE_LIVE_REGISTRY: readonly StripePriceRegistryRow[] = [
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_solo",
    tier: "solo",
    capacityMin: 1,
    capacityMax: 5,
    interval: "month",
    amountMinorNok: 79900,
    lookupKey: "aipify_booking_solo_monthly",
    priceId: "price_1UkyKfJYPkrdM68VhltIUd5L",
    productId: "prod_VmXP667gRQSGB7",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_solo",
    tier: "solo",
    capacityMin: 1,
    capacityMax: 5,
    interval: "year",
    amountMinorNok: 799000,
    lookupKey: "aipify_booking_solo_yearly",
    priceId: "price_1UkyLiJYPkrdM68VUf2wsb7Q",
    productId: "prod_VmXP667gRQSGB7",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_starter",
    tier: "starter",
    capacityMin: 6,
    capacityMax: 15,
    interval: "month",
    amountMinorNok: 179900,
    lookupKey: "aipify_booking_starter_monthly",
    priceId: "price_1UkyNoJYPkrdM68VeBjc4HnJ",
    productId: "prod_VmXSklwuyQO7Ek",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_starter",
    tier: "starter",
    capacityMin: 6,
    capacityMax: 15,
    interval: "year",
    amountMinorNok: 1799000,
    lookupKey: "aipify_booking_starter_yearly",
    priceId: "price_1UkyOzJYPkrdM68VU98coBLm",
    productId: "prod_VmXSklwuyQO7Ek",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_professional",
    tier: "professional",
    capacityMin: 16,
    capacityMax: 30,
    interval: "month",
    amountMinorNok: 399000,
    lookupKey: "aipify_booking_professional_monthly",
    priceId: "price_1UkyR2JYPkrdM68VADZv5w65",
    productId: "prod_VmXWwx4yoOx9pA",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_professional",
    tier: "professional",
    capacityMin: 16,
    capacityMax: 30,
    interval: "year",
    amountMinorNok: 3990000,
    lookupKey: "aipify_booking_professional_yearly",
    priceId: "price_1UkyS8JYPkrdM68VAUL5cZX7",
    productId: "prod_VmXWwx4yoOx9pA",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_business",
    tier: "business",
    capacityMin: 31,
    capacityMax: 45,
    interval: "month",
    amountMinorNok: 499000,
    lookupKey: "aipify_booking_business_monthly",
    priceId: "price_1UkyToJYPkrdM68VpeGTpTEW",
    productId: "prod_VmXY2qIfYZQUsQ",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_business",
    tier: "business",
    capacityMin: 31,
    capacityMax: 45,
    interval: "year",
    amountMinorNok: 4990000,
    lookupKey: "aipify_booking_business_yearly",
    priceId: "price_1UkyUxJYPkrdM68VToY3jYky",
    productId: "prod_VmXY2qIfYZQUsQ",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_premium",
    tier: "premium",
    capacityMin: 46,
    capacityMax: 70,
    interval: "month",
    amountMinorNok: 799000,
    lookupKey: "aipify_booking_premium_monthly",
    priceId: "price_1UkyWsJYPkrdM68VKTj3nS8K",
    productId: "prod_VmXcxOR4qC8BLM",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_premium",
    tier: "premium",
    capacityMin: 46,
    capacityMax: 70,
    interval: "year",
    amountMinorNok: 7990000,
    lookupKey: "aipify_booking_premium_yearly",
    priceId: "price_1UkyY4JYPkrdM68VlCC765qi",
    productId: "prod_VmXcxOR4qC8BLM",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_enterprise",
    tier: "enterprise",
    capacityMin: 71,
    capacityMax: 150,
    interval: "month",
    amountMinorNok: 2000000,
    lookupKey: "aipify_booking_enterprise_monthly",
    priceId: "price_1UkyZWJYPkrdM68V1jiExq0R",
    productId: "prod_VmXewNzJUi8Lfb",
  },
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    planKey: "booking_enterprise",
    tier: "enterprise",
    capacityMin: 71,
    capacityMax: 150,
    interval: "year",
    amountMinorNok: 20000000,
    lookupKey: "aipify_booking_enterprise_yearly",
    priceId: "price_1UkyavJYPkrdM68VKaEu9MPv",
    productId: "prod_VmXewNzJUi8Lfb",
  },
] as const;

/** Rental — section 48 V6. */
export const RENTAL_STRIPE_LIVE_REGISTRY: readonly StripePriceRegistryRow[] = [
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_solo",
    tier: "solo",
    capacityMin: 1,
    capacityMax: 5,
    interval: "month",
    amountMinorNok: 79900,
    lookupKey: "aipify_rental_solo_monthly",
    priceId: "price_1UlkTtJYPkrdM68VETb7JrMz",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_solo",
    tier: "solo",
    capacityMin: 1,
    capacityMax: 5,
    interval: "year",
    amountMinorNok: 799000,
    lookupKey: "aipify_rental_solo_yearly",
    priceId: "price_1UlkUqJYPkrdM68VA5bx99R9",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_starter",
    tier: "starter",
    capacityMin: 6,
    capacityMax: 15,
    interval: "month",
    amountMinorNok: 179900,
    lookupKey: "aipify_rental_starter_monthly",
    priceId: "price_1UlkXBJYPkrdM68VQXwebWJM",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_starter",
    tier: "starter",
    capacityMin: 6,
    capacityMax: 15,
    interval: "year",
    amountMinorNok: 1799000,
    lookupKey: "aipify_rental_starter_yearly",
    priceId: "price_1UlkXxJYPkrdM68VbGRPqb5D",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_professional",
    tier: "professional",
    capacityMin: 16,
    capacityMax: 30,
    interval: "month",
    amountMinorNok: 399000,
    lookupKey: "aipify_rental_professional_monthly",
    priceId: "price_1UlkZgJYPkrdM68VEbaZdqMD",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_professional",
    tier: "professional",
    capacityMin: 16,
    capacityMax: 30,
    interval: "year",
    amountMinorNok: 3990000,
    lookupKey: "aipify_rental_professional_yearly",
    priceId: "price_1UlkaHJYPkrdM68VCfmQqLk2",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_business",
    tier: "business",
    capacityMin: 31,
    capacityMax: 45,
    interval: "month",
    amountMinorNok: 499000,
    lookupKey: "aipify_rental_business_monthly",
    priceId: "price_1UlkccJYPkrdM68Vkihr0h1p",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_business",
    tier: "business",
    capacityMin: 31,
    capacityMax: 45,
    interval: "year",
    amountMinorNok: 4990000,
    lookupKey: "aipify_rental_business_yearly",
    priceId: "price_1Ulkd9JYPkrdM68VvrA7apFV",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_premium",
    tier: "premium",
    capacityMin: 46,
    capacityMax: 70,
    interval: "month",
    amountMinorNok: 799000,
    lookupKey: "aipify_rental_premium_monthly",
    priceId: "price_1Ulkf2JYPkrdM68VbsfpiMFK",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_premium",
    tier: "premium",
    capacityMin: 46,
    capacityMax: 70,
    interval: "year",
    amountMinorNok: 7990000,
    lookupKey: "aipify_rental_premium_yearly",
    priceId: "price_1UlkfpJYPkrdM68VufRutDXk",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_enterprise",
    tier: "enterprise",
    capacityMin: 71,
    capacityMax: 150,
    interval: "month",
    amountMinorNok: 2000000,
    lookupKey: "aipify_rental_enterprise_monthly",
    priceId: "price_1UlkhjJYPkrdM68VCp30KkXR",
    productId: null,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    planKey: "rental_enterprise",
    tier: "enterprise",
    capacityMin: 71,
    capacityMax: 150,
    interval: "year",
    amountMinorNok: 20000000,
    lookupKey: "aipify_rental_enterprise_yearly",
    priceId: "price_1UlkjFJYPkrdM68VF4qZ2w3G",
    productId: null,
  },
] as const;

export function allStripeRegistryRows(): readonly StripePriceRegistryRow[] {
  return [...BOOKING_STRIPE_LIVE_REGISTRY, ...RENTAL_STRIPE_LIVE_REGISTRY];
}

export function findRegistryRowByPriceId(priceId: string): StripePriceRegistryRow | undefined {
  return allStripeRegistryRows().find((r) => r.priceId === priceId);
}

/** Structural self-check — not live Stripe API verification. */
export function validateRegistryStructure(): {
  ok: boolean;
  bookingCount: number;
  rentalCount: number;
  issues: string[];
} {
  const issues: string[] = [];
  if (BOOKING_STRIPE_LIVE_REGISTRY.length !== 12) {
    issues.push("booking_registry_expected_12_prices");
  }
  if (RENTAL_STRIPE_LIVE_REGISTRY.length !== 12) {
    issues.push("rental_registry_expected_12_prices");
  }
  const ids = new Set<string>();
  for (const row of allStripeRegistryRows()) {
    if (ids.has(row.priceId)) issues.push(`duplicate_price:${row.priceId}`);
    ids.add(row.priceId);
    if (row.amountMinorNok <= 0) issues.push(`bad_amount:${row.priceId}`);
    if (row.interval === "year" && row.planKey) {
      const monthly = allStripeRegistryRows().find(
        (r) => r.planKey === row.planKey && r.interval === "month",
      );
      if (monthly && row.amountMinorNok !== monthly.amountMinorNok * 10) {
        issues.push(`annual_not_10x_monthly:${row.planKey}`);
      }
    }
  }
  return {
    ok: issues.length === 0,
    bookingCount: BOOKING_STRIPE_LIVE_REGISTRY.length,
    rentalCount: RENTAL_STRIPE_LIVE_REGISTRY.length,
    issues,
  };
}

/**
 * Compare observed Stripe price snapshot (from A1 RO fetch) to registry.
 * Does not call Stripe.
 */
export function reconcileObservedPrice(input: {
  priceId: string;
  livemode: boolean;
  active: boolean;
  currency: string;
  unitAmount: number;
  interval: "month" | "year";
  productId?: string | null;
}):
  | { ok: true; row: StripePriceRegistryRow }
  | { ok: false; reasons: string[] } {
  const row = findRegistryRowByPriceId(input.priceId);
  if (!row) return { ok: false, reasons: ["unrecognized_price_id"] };
  const reasons: string[] = [];
  if (!input.livemode) reasons.push("not_livemode");
  if (!input.active) reasons.push("not_active");
  if (input.currency.toLowerCase() !== "nok") reasons.push("currency_mismatch");
  if (input.unitAmount !== row.amountMinorNok) reasons.push("amount_mismatch");
  if (input.interval !== row.interval) reasons.push("interval_mismatch");
  if (row.productId && input.productId && input.productId !== row.productId) {
    reasons.push("product_association_mismatch");
  }
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, row };
}
