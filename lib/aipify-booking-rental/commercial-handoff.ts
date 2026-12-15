/**
 * Agent 1 commercial handoff — entitlement mapping without Stripe writes.
 * STRIPE_VERIFIED / PURCHASE_ACTIVATED remain false until A1 + owner gates clear.
 */

import type {
  AipifyBookableProductKey,
  CapacityTier,
  ProductEntitlementState,
} from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";
import {
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  STRIPE_REGISTRY_STATUS,
  findRegistryRowByPriceId,
  type StripePriceRegistryRow,
} from "./stripe-registries";
import { maxObjectsForTier } from "./capacity";

export type EntitlementHandoffRequest = {
  tenantId: string;
  productKey: AipifyBookableProductKey;
  stripePriceId: string;
  /** From A1 subscription sync — not invented here. */
  subscriptionActive: boolean;
  expiresAtIso: string | null;
};

export type EntitlementHandoffResult =
  | {
      ok: true;
      entitlement: ProductEntitlementState;
      registryRow: StripePriceRegistryRow;
      stripeVerified: true;
      purchaseActivated: false;
      catalogMappingVerified: boolean;
    }
  | {
      ok: false;
      code:
        | "unknown_price"
        | "product_mismatch"
        | "subscription_inactive"
        | "registry_incomplete";
      message: string;
    };

export function mapPriceToEntitlement(
  request: EntitlementHandoffRequest,
): EntitlementHandoffResult {
  const row = findRegistryRowByPriceId(request.stripePriceId);
  if (!row) {
    return {
      ok: false,
      code: "unknown_price",
      message: "Price ID is not in the owner-supplied Booking/Rental registry.",
    };
  }
  if (row.productKey !== request.productKey) {
    return {
      ok: false,
      code: "product_mismatch",
      message: "Price belongs to a different product key.",
    };
  }
  if (!request.subscriptionActive) {
    return {
      ok: false,
      code: "subscription_inactive",
      message: "Subscription is not active; entitlement stays inactive.",
    };
  }

  const entitlement: ProductEntitlementState = {
    tenantId: request.tenantId,
    productKey: request.productKey,
    tier: row.tier,
    active: true,
    maxObjects: row.capacityMax,
    expiresAtIso: request.expiresAtIso,
    stripePriceId: row.priceId,
    stripeProductId: row.productId,
  };

  return {
    ok: true,
    entitlement,
    registryRow: row,
    stripeVerified: STRIPE_REGISTRY_STATUS.stripeVerified,
    purchaseActivated: false,
    catalogMappingVerified: STRIPE_REGISTRY_STATUS.catalogMappingVerified,
  };
}

export function buildInactiveEntitlement(input: {
  tenantId: string;
  productKey: AipifyBookableProductKey;
  tier?: CapacityTier;
}): ProductEntitlementState {
  const tier = input.tier ?? "solo";
  return {
    tenantId: input.tenantId,
    productKey: input.productKey,
    tier,
    active: false,
    maxObjects: maxObjectsForTier(tier),
    expiresAtIso: null,
    stripePriceId: null,
    stripeProductId: null,
  };
}

/** Independent product enablement — Booking on does not imply Rental on. */
export function independentProductStates(input: {
  tenantId: string;
  bookingActive: boolean;
  rentalActive: boolean;
  bookingTier?: CapacityTier;
  rentalTier?: CapacityTier;
}): {
  booking: ProductEntitlementState;
  rental: ProductEntitlementState;
} {
  return {
    booking: input.bookingActive
      ? {
          ...buildInactiveEntitlement({
            tenantId: input.tenantId,
            productKey: AIPIFY_BOOKING_PRODUCT_KEY,
            tier: input.bookingTier,
          }),
          active: true,
        }
      : buildInactiveEntitlement({
          tenantId: input.tenantId,
          productKey: AIPIFY_BOOKING_PRODUCT_KEY,
          tier: input.bookingTier,
        }),
    rental: input.rentalActive
      ? {
          ...buildInactiveEntitlement({
            tenantId: input.tenantId,
            productKey: AIPIFY_RENTAL_PRODUCT_KEY,
            tier: input.rentalTier,
          }),
          active: true,
        }
      : buildInactiveEntitlement({
          tenantId: input.tenantId,
          productKey: AIPIFY_RENTAL_PRODUCT_KEY,
          tier: input.rentalTier,
        }),
  };
}

export type Agent1CatalogHandoffPayload = {
  engineVersion: "4.0.0";
  products: Array<{
    productKey: AipifyBookableProductKey;
    priceCount: number;
    priceIds: string[];
    currency: "nok";
    capacityModel: "object_count";
  }>;
  stripeRegistryStatus: typeof STRIPE_REGISTRY_STATUS;
  merchantPaymentPolicy: "status_only";
  requestedActions: readonly [
    "verify_live_prices_readonly",
    "map_catalog_entitlements",
    "do_not_create_stripe_objects",
  ];
};

export function buildAgent1CatalogHandoff(): Agent1CatalogHandoffPayload {
  return {
    engineVersion: "4.0.0",
    products: [
      {
        productKey: AIPIFY_BOOKING_PRODUCT_KEY,
        priceCount: BOOKING_STRIPE_LIVE_REGISTRY.length,
        priceIds: BOOKING_STRIPE_LIVE_REGISTRY.map((r) => r.priceId),
        currency: "nok",
        capacityModel: "object_count",
      },
      {
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
        priceCount: RENTAL_STRIPE_LIVE_REGISTRY.length,
        priceIds: RENTAL_STRIPE_LIVE_REGISTRY.map((r) => r.priceId),
        currency: "nok",
        capacityModel: "object_count",
      },
    ],
    stripeRegistryStatus: STRIPE_REGISTRY_STATUS,
    merchantPaymentPolicy: "status_only",
    requestedActions: [
      "verify_live_prices_readonly",
      "map_catalog_entitlements",
      "do_not_create_stripe_objects",
    ],
  };
}
