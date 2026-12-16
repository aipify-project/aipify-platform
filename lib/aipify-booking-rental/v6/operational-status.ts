/**
 * V6 operational status — distinguishes fixture code from durable LIVE operation.
 * Never claims OPERATIONAL from merge or fixture tests alone.
 */

import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_DURABLE_SAFETY_VERIFIED,
} from "@/lib/appointment-booking-engine/v2/types";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "../v5/commercial-activation";
import { WIX_BILLING_APPROVAL } from "@/lib/aipify-connect/wix-billing";
import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
} from "@/lib/aipify-connect";

export type ProductRuntimeMode =
  | "fixture"
  | "durable_blocked"
  | "entitlement_inactive"
  | "durable_ready";

export type LaneOperationalFlags = {
  CODE_COMPLETE: boolean;
  MERGED: boolean;
  PRODUCTION_DEPLOYED: boolean | "unknown";
  RUNTIME_EVIDENCE: "fixture" | "durable_staging" | "durable_production" | "none";
  OWNER_VISUAL_QA: "NOT_RUN" | "PASS" | "BLOCKED";
  OPERATIONAL: boolean;
  OVERALL_COMPLETE: boolean;
};

export type BookableLaneStatus = {
  lane: "booking" | "rental" | "calendar" | "connect" | "wix" | "license" | "widget" | "worker" | "purchase";
  runtimeMode: ProductRuntimeMode;
  flags: LaneOperationalFlags;
  blockers: string[];
  notes: string;
};

export function resolveBookingRuntimeMode(input: {
  entitlementActive: boolean;
}): ProductRuntimeMode {
  if (!BOOKING_DURABLE_SAFETY_VERIFIED) {
    return input.entitlementActive ? "durable_blocked" : "fixture";
  }
  if (!input.entitlementActive || !BOOKING_ACTIVATION_ENABLED) {
    return "entitlement_inactive";
  }
  return "durable_ready";
}

export function resolveRentalRuntimeMode(input: {
  entitlementActive: boolean;
  rentalDurableSchemaVerified: boolean;
}): ProductRuntimeMode {
  if (!input.rentalDurableSchemaVerified || !BOOKING_DURABLE_SAFETY_VERIFIED) {
    return input.entitlementActive ? "durable_blocked" : "fixture";
  }
  if (!input.entitlementActive) return "entitlement_inactive";
  return "durable_ready";
}

/** Authoritative snapshot for APP APIs and RESULT — fail-closed defaults. */
export function buildV6OperationalSnapshot(input?: {
  bookingEntitlementActive?: boolean;
  rentalEntitlementActive?: boolean;
  rentalDurableSchemaVerified?: boolean;
  productionDeployed?: boolean | "unknown";
}): {
  snapshotId: "v6_operational_completion";
  checkoutOpen: false;
  durableOverlapSqlVerified: boolean;
  bookingActivationEnabled: false;
  connectRobotsActivated: false;
  lanes: BookableLaneStatus[];
} {
  const bookingEntitlement = Boolean(input?.bookingEntitlementActive);
  const rentalEntitlement = Boolean(input?.rentalEntitlementActive);
  const rentalDurable = Boolean(input?.rentalDurableSchemaVerified);
  const deployed = input?.productionDeployed ?? "unknown";

  const bookingMode = resolveBookingRuntimeMode({ entitlementActive: bookingEntitlement });
  const rentalMode = resolveRentalRuntimeMode({
    entitlementActive: rentalEntitlement,
    rentalDurableSchemaVerified: rentalDurable,
  });

  const baseFlags = (partial: Partial<LaneOperationalFlags>): LaneOperationalFlags => ({
    CODE_COMPLETE: true,
    MERGED: true,
    PRODUCTION_DEPLOYED: deployed,
    RUNTIME_EVIDENCE: "fixture",
    OWNER_VISUAL_QA: "NOT_RUN",
    OPERATIONAL: false,
    OVERALL_COMPLETE: false,
    ...partial,
  });

  return {
    snapshotId: "v6_operational_completion",
    checkoutOpen: false,
    durableOverlapSqlVerified: BOOKING_DURABLE_SAFETY_VERIFIED,
    bookingActivationEnabled: false,
    connectRobotsActivated: false,
    lanes: [
      {
        lane: "booking",
        runtimeMode: bookingMode,
        flags: baseFlags({
          CODE_COMPLETE: true,
          RUNTIME_EVIDENCE: BOOKING_DURABLE_SAFETY_VERIFIED
            ? "durable_production"
            : "fixture",
          OPERATIONAL: false,
        }),
        blockers: [
          ...(BOOKING_DURABLE_SAFETY_VERIFIED
            ? []
            : ["overlap_sql_not_applied"]),
          ...(BOOKING_ACTIVATION_ENABLED ? [] : ["booking_activation_disabled"]),
          ...(bookingEntitlement ? [] : ["entitlement_inactive"]),
          ...(CHECKOUT_OPEN_FOR_BOOKING_RENTAL ? [] : ["checkout_closed"]),
        ],
        notes:
          "Production overlap table + helper verified; customer activation and checkout remain separate YES.",
      },
      {
        lane: "rental",
        runtimeMode: rentalMode,
        flags: baseFlags({
          CODE_COMPLETE: true,
          RUNTIME_EVIDENCE: BOOKING_DURABLE_SAFETY_VERIFIED
            ? "durable_production"
            : "fixture",
          OPERATIONAL: false,
        }),
        blockers: [
          "rental_durable_schema_not_applied",
          ...(BOOKING_DURABLE_SAFETY_VERIFIED ? [] : ["shared_overlap_sql_not_applied"]),
          ...(rentalEntitlement ? [] : ["entitlement_inactive"]),
          ...(CHECKOUT_OPEN_FOR_BOOKING_RENTAL ? [] : ["checkout_closed"]),
        ],
        notes:
          "Shared overlap SQL on Production; rental-specific durable writers + entitlement still required.",
      },
      {
        lane: "calendar",
        runtimeMode: BOOKING_DURABLE_SAFETY_VERIFIED ? "entitlement_inactive" : "fixture",
        flags: baseFlags({ CODE_COMPLETE: true, OPERATIONAL: false }),
        blockers: ["shared_projection_depends_on_durable_reservations"],
        notes: "Shared day/week/month projection exists; no second calendar store.",
      },
      {
        lane: "connect",
        runtimeMode: CONNECT_DURABLE_PERSISTENCE_VERIFIED ? "entitlement_inactive" : "fixture",
        flags: baseFlags({
          CODE_COMPLETE: true,
          RUNTIME_EVIDENCE: "fixture",
          OPERATIONAL: false,
        }),
        blockers: [
          ...(CONNECT_DURABLE_PERSISTENCE_VERIFIED ? [] : ["connect_durable_persistence_unverified"]),
          ...(CONNECT_ROBOTS_ACTIVATED ? [] : ["robots_off"]),
        ],
        notes: "Shopify/Woo/WP/Wix contracts code_ready; robots and durable claims off.",
      },
      {
        lane: "wix",
        runtimeMode: "durable_blocked",
        flags: baseFlags({ CODE_COMPLETE: true, OPERATIONAL: false }),
        blockers: [
          ...(WIX_BILLING_APPROVAL.credentialsProvisionAuthorized
            ? []
            : ["wix_credentials_yes"]),
          ...(WIX_BILLING_APPROVAL.liveWebhooksAuthorized ? [] : ["wix_webhooks_yes"]),
          ...(WIX_BILLING_APPROVAL.marketplacePublicationAuthorized
            ? []
            : ["wix_marketplace_yes"]),
        ],
        notes: `Case ${WIX_BILLING_APPROVAL.caseId} rules clarified; live activation gated.`,
      },
      {
        lane: "license",
        runtimeMode: "entitlement_inactive",
        flags: baseFlags({ CODE_COMPLETE: true, OPERATIONAL: false }),
        blockers: ["purchase_activation_yes", "checkout_closed"],
        notes: "24 LIVE Stripe bindings preserved; purchasable=false.",
      },
      {
        lane: "widget",
        runtimeMode: "durable_blocked",
        flags: baseFlags({ CODE_COMPLETE: true, OPERATIONAL: false }),
        blockers: ["page_studio_live_embed_yes", "entitlement_inactive"],
        notes: "Page Studio contracts bind Core; live embed YES-gated (A4).",
      },
      {
        lane: "worker",
        runtimeMode: "durable_blocked",
        flags: baseFlags({ CODE_COMPLETE: true, OPERATIONAL: false }),
        blockers: ["robot_activation_yes"],
        notes: "No new cron/worker; Connect robots remain off.",
      },
      {
        lane: "purchase",
        runtimeMode: "entitlement_inactive",
        flags: baseFlags({
          CODE_COMPLETE: true,
          OPERATIONAL: false,
          OVERALL_COMPLETE: false,
        }),
        blockers: ["checkout_closed", "operational_acceptance_incomplete"],
        notes: "CHECKOUT_OPEN_FOR_BOOKING_RENTAL=false until operational acceptance.",
      },
    ],
  };
}

export const V6_SQL_ARTIFACTS = {
  forwardPath:
    "supabase/migrations/candidates/20261215140000_booking_reservation_overlap_safety_v2.sql",
  forwardSha256:
    "06f179fc8b3e9424e2116acf799d1539419a7731ca99852cc2fe2f9f4cb10a9f",
  rollbackPath:
    "supabase/migrations/candidates/20261215140000_booking_reservation_overlap_safety_v2.rollback.sql",
  rollbackSha256:
    "ef4560d43435affd413105b6f4b589e73b24869eb0703524d1481d39ae51eb31",
  verifyPath:
    "supabase/migrations/candidates/20261215140000_booking_reservation_overlap_safety_v2.verify.sql",
  verifySha256:
    "dd853190c1037e02901b77f51d87f7eff3dfa3691cd7b1d5086212f430b21b60",
  applied: true,
  targetWhenAuthorized: "qbcqoixhrvhnuwphefvw",
  ownerYesToken:
    "YES_BOOKING_RENTAL_V6_OVERLAP_SAFETY_SQL_PRODUCTION_CORE_AIPIFY_GROUP_AS",
  productionApplyEvidencePath:
    "docs/architecture/AIPIFY_AGENT_5_BOOKING_RENTAL_V6_OVERLAP_SQL_PRODUCTION_APPLY_RESULT.text",
  nonProductionVerified: true,
  nonProductionEvidencePath:
    "docs/architecture/AIPIFY_AGENT_5_BOOKING_RENTAL_V6_NONPROD_OVERLAP_RUNTIME_EVIDENCE.text",
} as const;
