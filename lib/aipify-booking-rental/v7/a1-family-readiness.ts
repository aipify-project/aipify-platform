/**
 * V7 → Agent 1 family readiness handoff (Booking can progress before Rental).
 */

import {
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  STRIPE_REGISTRY_STATUS,
  validateRegistryStructure,
} from "../stripe-registries";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "../v5/commercial-activation";
import { BOOKING_RENTAL_MENU_SURFACES } from "../v6/a1-purchase-menu-activation";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  RENTAL_DURABLE_SCHEMA_APPLIED,
  bookingWritersReady,
  rentalDurableReady,
} from "./durable-runtime";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

export type FamilyReadiness = {
  productKey: "aipify_booking" | "aipify_rental";
  schemaRpcReady: boolean;
  entitlementReady: boolean;
  menuDescriptorReady: boolean;
  accessSmokeReady: boolean;
  purchasePackReady: boolean;
  blockers: string[];
};

export function buildAgent1FamilyReadinessHandoff() {
  const registry = validateRegistryStructure();
  const booking: FamilyReadiness = {
    productKey: "aipify_booking",
    schemaRpcReady: bookingWritersReady(),
    entitlementReady: false,
    menuDescriptorReady: true,
    accessSmokeReady: false,
    purchasePackReady: false,
    blockers: [
      ...(BOOKING_DURABLE_SAFETY_VERIFIED ? [] : ["production_overlap_missing"]),
      ...(BOOKING_V2_DURABLE_WRITERS_APPLIED ? [] : ["v7_writer_rpcs_not_applied"]),
      "staging_overlap_missing",
      "entitlement_inactive",
      "checkout_closed",
      "authorized_staging_smoke_pending",
    ],
  };

  const rental: FamilyReadiness = {
    productKey: "aipify_rental",
    schemaRpcReady: rentalDurableReady(),
    entitlementReady: false,
    menuDescriptorReady: true,
    accessSmokeReady: false,
    purchasePackReady: false,
    blockers: [
      ...(RENTAL_DURABLE_SCHEMA_APPLIED ? [] : ["rental_durable_schema_missing"]),
      ...(BOOKING_V2_DURABLE_WRITERS_APPLIED ? [] : ["shared_writer_rpcs_not_applied"]),
      "entitlement_inactive",
      "checkout_closed",
      "authorized_staging_smoke_pending",
    ],
  };

  return {
    contractId: "a5_to_a1_family_readiness_v7" as const,
    independentFamilies: true as const,
    bookingCanProgressBeforeRental: true as const,
    checkoutOpen: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    stripe: {
      bookingPrices: BOOKING_STRIPE_LIVE_REGISTRY.length,
      rentalPrices: RENTAL_STRIPE_LIVE_REGISTRY.length,
      total: BOOKING_STRIPE_LIVE_REGISTRY.length + RENTAL_STRIPE_LIVE_REGISTRY.length,
      preserveAll24: true as const,
      registryOk: registry.ok,
      status: STRIPE_REGISTRY_STATUS,
    },
    menuSurfaces: BOOKING_RENTAL_MENU_SURFACES,
    families: { booking, rental },
    activationSequence: [
      "verified_payment_or_free_entitlement",
      "entitlement_grant_per_product",
      "schema_rpc_ready",
      "permissions",
      "readonly_validation",
      "smoke",
      "native_menu",
      "feature_access",
    ] as const,
    requestedA1Actions: [
      "keep_24_bindings",
      "do_not_open_checkout_until_family_ready",
      "coordinate_staging_test_payment_per_family",
      "no_manual_entitlement_insert",
    ] as const,
  };
}
