/**
 * V7 durable runtime gates — never present fixture as LIVE Production evidence.
 */

import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "../v5/commercial-activation";

/**
 * True after Staging+Production writer RPCs applied under V7 Token B sequence.
 * Checkout/entitlements remain closed.
 */
export const BOOKING_V2_DURABLE_WRITERS_APPLIED = true as const;

/** Rental-specific durable inventory/fulfillment schema — flip only after YES + Staging verify. */
export const RENTAL_DURABLE_SCHEMA_APPLIED = false as const;

export const V7_STAGING_PROJECT_REF = "auedugihkduoaikfusqe" as const;
export const V7_PRODUCTION_PROJECT_REF = "qbcqoixhrvhnuwphefvw" as const;

export const V7_SQL_ARTIFACTS = {
  writersForwardPath:
    "supabase/migrations/candidates/20261216120000_booking_v2_durable_runtime_writers_v7.sql",
  writersForwardSha256:
    "7d6798ecdf00872bc19dac349aa7b23200c23dcfff05bd1fdc8cbfd776d989c6",
  writersRollbackPath:
    "supabase/migrations/candidates/20261216120000_booking_v2_durable_runtime_writers_v7.rollback.sql",
  writersRollbackSha256:
    "2374bb9a4958187f967005c11c62072a543bf44abb48ff8a9e022571ab25079c",
  writersVerifyPath:
    "supabase/migrations/candidates/20261216120000_booking_v2_durable_runtime_writers_v7.verify.sql",
  writersVerifySha256:
    "6845350aa9bdf7134e9c296b0184d394544252d0f311846d3d9da364c548a22c",
  /** Sealed V6 overlap bytes — do not reapply. */
  overlapForwardPath:
    "supabase/migrations/candidates/20261215140000_booking_reservation_overlap_safety_v2.sql",
  overlapForwardSha256:
    "06f179fc8b3e9424e2116acf799d1539419a7731ca99852cc2fe2f9f4cb10a9f",
  overlapRollbackSha256:
    "ef4560d43435affd413105b6f4b589e73b24869eb0703524d1481d39ae51eb31",
  overlapVerifySha256:
    "dd853190c1037e02901b77f51d87f7eff3dfa3691cd7b1d5086212f430b21b60",
  rentalForwardPath:
    "supabase/migrations/candidates/20261216140000_rental_v1_durable_runtime_v7.sql",
  rentalForwardSha256:
    "665fcbe4b6fb439c1a1b84d00aa78a337a29d1ea527f00e5c2e036f683172778",
  rentalRollbackPath:
    "supabase/migrations/candidates/20261216140000_rental_v1_durable_runtime_v7.rollback.sql",
  rentalRollbackSha256:
    "4206b7099a5ffa7cf718d0a2b835d993e20d3478ff7f6c1389bd5fe551b16362",
  rentalVerifyPath:
    "supabase/migrations/candidates/20261216140000_rental_v1_durable_runtime_v7.verify.sql",
  rentalVerifySha256:
    "f39d363f26d7ba116d511ff2b331d2355dcebf5218aaa90d80ad3985f338882f",
  writersApplied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
  productionOverlapApplied: BOOKING_DURABLE_SAFETY_VERIFIED,
  /** Flipped after Staging Token A apply+verify 2026-12-16. */
  stagingOverlapApplied: true,
  /** Flipped after Staging Token B writers apply+runtime verify 2026-12-16. */
  stagingWritersApplied: true,
  /** Flipped after Production Token B writers apply+verify 2026-12-16. */
  productionWritersApplied: true,
  /** Remains false until Token C Staging apply + runtime verify. */
  stagingRentalSchemaApplied: false,
  productionRentalSchemaApplied: false,
} as const;

export type EvidenceSource =
  | "durable_sql"
  | "apt610_rpc"
  | "fixture_explicit"
  | "unavailable";

export type FamilyRuntimeFlags = {
  CODE_COMPLETE: boolean;
  MERGED: boolean;
  PRODUCTION_DEPLOYED: boolean | "unknown";
  PRODUCTION_OVERLAP_SQL_APPLIED: boolean;
  BOOKING_DURABLE_RUNTIME_VERIFIED: boolean;
  RENTAL_DURABLE_RUNTIME_VERIFIED: boolean;
  CALENDAR_RUNTIME_VERIFIED: boolean;
  STRIPE_MAPPING_VERIFIED: boolean;
  ENTITLEMENT_MENU_ACCESS_VERIFIED: boolean;
  CHECKOUT_ACTIVATED: boolean;
  PUBLIC_WIDGET_VERIFIED: boolean;
  KOMPIS_ACTION_VERIFIED: boolean;
  CONNECT_PROVIDER_RUNTIME_VERIFIED: boolean;
  WIX_BILLING_LIVE: boolean;
  ROBOTS_ACTIVATED: boolean;
  RUNTIME_EVIDENCE: EvidenceSource;
  OWNER_VISUAL_QA: "NOT_RUN" | "PASS" | "BLOCKED";
  OVERALL_COMPLETE: boolean;
};

export function buildV7RuntimeFlags(): FamilyRuntimeFlags {
  return {
    CODE_COMPLETE: true,
    MERGED: false,
    PRODUCTION_DEPLOYED: "unknown",
    PRODUCTION_OVERLAP_SQL_APPLIED: BOOKING_DURABLE_SAFETY_VERIFIED,
    BOOKING_DURABLE_RUNTIME_VERIFIED: BOOKING_V2_DURABLE_WRITERS_APPLIED,
    RENTAL_DURABLE_RUNTIME_VERIFIED: false,
    CALENDAR_RUNTIME_VERIFIED: false,
    STRIPE_MAPPING_VERIFIED: true,
    ENTITLEMENT_MENU_ACCESS_VERIFIED: false,
    CHECKOUT_ACTIVATED: CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
    PUBLIC_WIDGET_VERIFIED: false,
    KOMPIS_ACTION_VERIFIED: false,
    CONNECT_PROVIDER_RUNTIME_VERIFIED: false,
    WIX_BILLING_LIVE: false,
    ROBOTS_ACTIVATED: false,
    RUNTIME_EVIDENCE: BOOKING_V2_DURABLE_WRITERS_APPLIED
      ? "durable_sql"
      : "unavailable",
    OWNER_VISUAL_QA: "NOT_RUN",
    OVERALL_COMPLETE: false,
  };
}

export function bookingWritersReady(): boolean {
  return BOOKING_DURABLE_SAFETY_VERIFIED && BOOKING_V2_DURABLE_WRITERS_APPLIED;
}

export function rentalDurableReady(): boolean {
  return bookingWritersReady() && RENTAL_DURABLE_SCHEMA_APPLIED;
}
