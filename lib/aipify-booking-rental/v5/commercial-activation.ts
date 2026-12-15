/**
 * Commercial readiness contracts for Agent 1 coordination (V5).
 * Preserves verified LIVE Stripe bindings; checkout stays closed until operational acceptance.
 */

import type { AipifyBookableProductKey, ProductEntitlementState } from "../types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "../types";
import {
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  STRIPE_REGISTRY_STATUS,
  findRegistryRowByPriceId,
} from "../stripe-registries";
import { mapPriceToEntitlement, buildInactiveEntitlement } from "../commercial-handoff";
import { maxObjectsForTier } from "../capacity";

export const CHECKOUT_OPEN_FOR_BOOKING_RENTAL = false as const;

export type UpgradePathway = {
  fromTier: string;
  toTier: string;
  fromMax: number | null;
  toMax: number | null;
  requiresCheckout: true;
  checkoutOpen: false;
};

export function listUpgradePathways(productKey: AipifyBookableProductKey): UpgradePathway[] {
  const rows =
    productKey === AIPIFY_BOOKING_PRODUCT_KEY
      ? BOOKING_STRIPE_LIVE_REGISTRY.filter((r) => r.interval === "month")
      : RENTAL_STRIPE_LIVE_REGISTRY.filter((r) => r.interval === "month");
  const pathways: UpgradePathway[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const from = rows[i]!;
    const to = rows[i + 1]!;
    pathways.push({
      fromTier: from.tier,
      toTier: to.tier,
      fromMax: from.capacityMax,
      toMax: to.capacityMax,
      requiresCheckout: true,
      checkoutOpen: false,
    });
  }
  return pathways;
}

export function activateEntitlementFromVerifiedPrice(input: {
  tenantId: string;
  productKey: AipifyBookableProductKey;
  stripePriceId: string;
  subscriptionActive: boolean;
  expiresAtIso: string | null;
  /** Operational acceptance gate — false keeps purchase path closed. */
  operationalAcceptance: boolean;
}):
  | { ok: true; entitlement: ProductEntitlementState; checkoutOpen: false }
  | { ok: false; code: string } {
  if (!STRIPE_REGISTRY_STATUS.stripeVerified) {
    return { ok: false, code: "stripe_not_verified" };
  }
  if (!STRIPE_REGISTRY_STATUS.catalogMappingVerified) {
    return { ok: false, code: "catalog_not_mapped" };
  }
  if (!findRegistryRowByPriceId(input.stripePriceId)) {
    return { ok: false, code: "unrecognized_price" };
  }
  if (!input.operationalAcceptance || !CHECKOUT_OPEN_FOR_BOOKING_RENTAL) {
    // Map entitlement contract without opening checkout.
    const mapped = mapPriceToEntitlement({
      tenantId: input.tenantId,
      productKey: input.productKey,
      stripePriceId: input.stripePriceId,
      subscriptionActive: input.subscriptionActive,
      expiresAtIso: input.expiresAtIso,
    });
    if (!mapped.ok) return { ok: false, code: mapped.code };
    return {
      ok: true,
      entitlement: {
        ...mapped.entitlement,
        // Keep inactive until purchase activation YES even if subscription flag true in fixture.
        active: false,
      },
      checkoutOpen: false,
    };
  }
  return { ok: false, code: "checkout_blocked_until_acceptance" };
}

export function buildCommercialAgent1Handoff() {
  return {
    ownerAgent: 5,
    commercialAgent: 1,
    bookingPriceCount: BOOKING_STRIPE_LIVE_REGISTRY.length,
    rentalPriceCount: RENTAL_STRIPE_LIVE_REGISTRY.length,
    stripeVerified: STRIPE_REGISTRY_STATUS.stripeVerified,
    catalogMappingVerified: STRIPE_REGISTRY_STATUS.catalogMappingVerified,
    purchaseActivated: STRIPE_REGISTRY_STATUS.purchaseActivated,
    checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    rules: {
      preserveAll24Bindings: true,
      noAipifyTransactionCommissionOnMerchantSales: true,
      noMerchantFundCustody: true,
      capacityServerSide: true,
      independentProductEntitlements: true,
    },
    defaultInactive: {
      booking: buildInactiveEntitlement({
        tenantId: "template",
        productKey: AIPIFY_BOOKING_PRODUCT_KEY,
        tier: "solo",
      }),
      rental: buildInactiveEntitlement({
        tenantId: "template",
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
        tier: "solo",
      }),
    },
    soloMax: maxObjectsForTier("solo"),
  };
}
