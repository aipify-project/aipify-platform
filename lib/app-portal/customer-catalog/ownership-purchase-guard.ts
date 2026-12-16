/**
 * Display/purchase guard: preserve existing subscriptions — never treat owned
 * products as fresh purchases. Checkout activation remains separately gated.
 */

import type { CatalogDisplayPlan, CatalogProduct } from "./catalog-types";

export type OwnershipPurchaseGuard = {
  /** Product already entitled in this workspace. */
  owned: boolean;
  /** Lifetime / non-renewing ownership — never re-offer purchase. */
  lifetime: boolean;
  /** Selected plan matches current entitled plan — block duplicate buy of same tier. */
  isCurrentPlan: boolean;
  /** True only when a new purchase CTA may be considered (still subject to checkoutEnabled + offerId). */
  mayOfferPurchase: boolean;
};

export function evaluateOwnershipPurchaseGuard(input: {
  product: Pick<CatalogProduct, "state" | "lifetime" | "currentPlanId" | "checkoutEnabled">;
  selectedPlanId?: string | null;
}): OwnershipPurchaseGuard {
  const owned = input.product.state === "active";
  const lifetime = Boolean(input.product.lifetime);
  const selected = (input.selectedPlanId ?? "").trim();
  const current = (input.product.currentPlanId ?? "").trim();
  const isCurrentPlan = Boolean(selected && current && selected === current);

  const mayOfferPurchase =
    input.product.checkoutEnabled &&
    !owned &&
    !lifetime &&
    !isCurrentPlan &&
    input.product.state === "not_licensed";

  return { owned, lifetime, isCurrentPlan, mayOfferPurchase };
}

/** Prefer featured sealed tiers (e.g. Storage 25 GB) when presenting plan grids. */
export function sortPlansWithFeaturedFirst(plans: CatalogDisplayPlan[]): CatalogDisplayPlan[] {
  return [...plans].sort((a, b) => {
    const af = a.featured ? 0 : 1;
    const bf = b.featured ? 0 : 1;
    if (af !== bf) return af - bf;
    const am = a.prices.find((p) => p.interval === "month")?.amount ?? Number.POSITIVE_INFINITY;
    const bm = b.prices.find((p) => p.interval === "month")?.amount ?? Number.POSITIVE_INFINITY;
    return am - bm;
  });
}
