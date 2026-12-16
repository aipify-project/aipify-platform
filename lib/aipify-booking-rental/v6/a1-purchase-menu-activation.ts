/**
 * Agent 1 coordination — purchase → entitlement → menu access contracts.
 * Checkout stays closed; preserves the 24 LIVE Stripe bindings.
 */

import {
  AIPIFY_BOOKING_PRODUCT_KEY,
  AIPIFY_RENTAL_PRODUCT_KEY,
  type AipifyBookableProductKey,
  type ProductEntitlementState,
} from "../types";
import {
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  STRIPE_REGISTRY_STATUS,
  validateRegistryStructure,
} from "../stripe-registries";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL, buildCommercialAgent1Handoff } from "../v5/commercial-activation";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

export const A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED =
  "YES_BOOKING_RENTAL_PURCHASE_CHECKOUT_OPEN_AIPIFY_GROUP_AS" as const;

export type ProductMenuSurface = {
  productKey: AipifyBookableProductKey;
  navId: "appointmentBookingEngine" | "aipifyRentalEngine";
  href: "/app/appointments" | "/app/rental";
  priceCount: number;
};

export const BOOKING_RENTAL_MENU_SURFACES: readonly ProductMenuSurface[] = [
  {
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    navId: "appointmentBookingEngine",
    href: "/app/appointments",
    priceCount: BOOKING_STRIPE_LIVE_REGISTRY.length,
  },
  {
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    navId: "aipifyRentalEngine",
    href: "/app/rental",
    priceCount: RENTAL_STRIPE_LIVE_REGISTRY.length,
  },
] as const;

export type MenuAccessDecision = {
  productKey: AipifyBookableProductKey;
  navId: ProductMenuSurface["navId"];
  href: ProductMenuSurface["href"];
  showInMenu: boolean;
  accessMode: "hidden" | "setup_locked" | "licensed_open";
  reason: string;
};

/** Resolve menu visibility from entitlement — never invents paid access. */
export function resolveProductMenuAccess(input: {
  entitlement: ProductEntitlementState;
}): MenuAccessDecision {
  const surface = BOOKING_RENTAL_MENU_SURFACES.find(
    (s) => s.productKey === input.entitlement.productKey,
  );
  if (!surface) {
    return {
      productKey: input.entitlement.productKey,
      navId: "appointmentBookingEngine",
      href: "/app/appointments",
      showInMenu: false,
      accessMode: "hidden",
      reason: "unknown_product",
    };
  }

  if (!input.entitlement.active) {
    return {
      productKey: surface.productKey,
      navId: surface.navId,
      href: surface.href,
      showInMenu: true,
      accessMode: "setup_locked",
      reason: "entitlement_inactive_checkout_closed",
    };
  }

  if (!BOOKING_DURABLE_SAFETY_VERIFIED) {
    return {
      productKey: surface.productKey,
      navId: surface.navId,
      href: surface.href,
      showInMenu: true,
      accessMode: "setup_locked",
      reason: "durable_overlap_unverified",
    };
  }

  return {
    productKey: surface.productKey,
    navId: surface.navId,
    href: surface.href,
    showInMenu: true,
    accessMode: "licensed_open",
    reason: "entitlement_active_durable_ready",
  };
}

export function buildAgent1PurchaseMenuActivationContract() {
  const registry = validateRegistryStructure();
  const commercial = buildCommercialAgent1Handoff();

  return {
    contractId: "a5_to_a1_purchase_entitlement_menu_v6" as const,
    checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    purchaseActivationTokenRequired: A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED,
    durableOverlapVerified: BOOKING_DURABLE_SAFETY_VERIFIED,
    stripeBindings: {
      booking: BOOKING_STRIPE_LIVE_REGISTRY.length,
      rental: RENTAL_STRIPE_LIVE_REGISTRY.length,
      total: BOOKING_STRIPE_LIVE_REGISTRY.length + RENTAL_STRIPE_LIVE_REGISTRY.length,
      preserveAll24: true as const,
      registryOk: registry.ok,
      registryIssues: registry.issues,
      stripeVerified: STRIPE_REGISTRY_STATUS.stripeVerified,
      catalogMappingVerified: STRIPE_REGISTRY_STATUS.catalogMappingVerified,
      purchaseActivated: STRIPE_REGISTRY_STATUS.purchaseActivated,
    },
    menuSurfaces: BOOKING_RENTAL_MENU_SURFACES,
    activationOrder: [
      "verified_payment_evidence",
      "tenant_entitlement_grant_per_product",
      "schema_rpc_ready_overlap_sql",
      "permissions_scope",
      "readonly_smoke",
      "menu_and_licensed_access",
    ] as const,
    independentProducts: true as const,
    commercial,
    blockers: [
      ...(CHECKOUT_OPEN_FOR_BOOKING_RENTAL ? [] : ["checkout_closed"]),
      ...(BOOKING_DURABLE_SAFETY_VERIFIED ? [] : ["production_overlap_sql_unverified"]),
      ...(STRIPE_REGISTRY_STATUS.purchaseActivated ? [] : ["purchase_not_activated"]),
    ],
  };
}
