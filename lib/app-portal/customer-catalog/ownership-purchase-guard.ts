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

  // Owned workspaces may still select a higher plan (upgrade). Only the
  // current tier / lifetime ownership must block as “Already Owned”.
  const mayOfferPurchase =
    input.product.checkoutEnabled &&
    !lifetime &&
    !isCurrentPlan &&
    (input.product.state === "not_licensed" || owned);

  return { owned, lifetime, isCurrentPlan, mayOfferPurchase };
}

/** Ascending month price — hosting-style package order. */
export function sortPlansByPriceAscending(plans: CatalogDisplayPlan[]): CatalogDisplayPlan[] {
  return [...plans].sort((a, b) => {
    const am = a.prices.find((p) => p.interval === "month")?.amount
      ?? a.prices.find((p) => p.interval === "year")?.amount
      ?? a.prices[0]?.amount
      ?? Number.POSITIVE_INFINITY;
    const bm = b.prices.find((p) => p.interval === "month")?.amount
      ?? b.prices.find((p) => p.interval === "year")?.amount
      ?? b.prices[0]?.amount
      ?? Number.POSITIVE_INFINITY;
    return am - bm;
  });
}

/** @deprecated Prefer sortPlansByPriceAscending + resolvePopularPlanId. */
export function sortPlansWithFeaturedFirst(plans: CatalogDisplayPlan[]): CatalogDisplayPlan[] {
  const ordered = sortPlansByPriceAscending(plans);
  const popularId = resolvePopularPlanId(ordered);
  if (!popularId) return ordered;
  return [...ordered].sort((a, b) => {
    if (a.id === popularId) return -1;
    if (b.id === popularId) return 1;
    return 0;
  });
}

/**
 * Core recommended/featured wins. Otherwise second actual tier (not first)
 * when at least two packages exist — launch “Populær” default.
 */
export function resolvePopularPlanId(plans: CatalogDisplayPlan[]): string | null {
  if (plans.length === 0) return null;
  const featured = plans.find((plan) => plan.featured);
  if (featured) return featured.id;
  if (plans.length >= 2) return plans[1]!.id;
  return plans[0]!.id;
}
