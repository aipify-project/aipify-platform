/**
 * V7 rental center — never sells fixture rows as Production durable state.
 * Preserves AipifyRentalCenter row/section shape for the APP panel.
 */

import {
  buildFixtureRentalCenter,
  type AipifyRentalCenter,
} from "@/lib/aipify-rental-engine/fixture-center";
import {
  buildV7RuntimeFlags,
  rentalDurableReady,
  type EvidenceSource,
} from "./durable-runtime";

export type RentalCenterV7 = Omit<AipifyRentalCenter, "runtimeMode" | "available" | "entitlementActive"> & {
  found: true;
  available: boolean;
  entitlementActive: boolean;
  evidenceSource: EvidenceSource;
  runtimeMode: "durable_ready" | "durable_blocked" | "fixture_explicit";
  v7: ReturnType<typeof buildV7RuntimeFlags>;
  privacy_note: string;
  blockers: string[];
};

export function buildRentalCenterV7Response(input?: {
  entitlementActive?: boolean;
}): RentalCenterV7 {
  const entitlementActive = Boolean(input?.entitlementActive);
  const flags = buildV7RuntimeFlags();
  const fixture = buildFixtureRentalCenter();

  const zeroStats = {
    activeReservations: 0,
    assets: 0,
    returnDue: 0,
    maintenance: 0,
  } as const;

  if (rentalDurableReady() && entitlementActive) {
    return {
      ...fixture,
      found: true,
      available: true,
      entitlementActive: true,
      evidenceSource: "durable_sql",
      runtimeMode: "durable_ready",
      stats: { ...zeroStats },
      reservations: [],
      assets: [],
      handover: [],
      maintenance: [],
      payments: [],
      reports: [],
      calendarBlocks: [],
      v7: flags,
      privacy_note: "Rental durable path ready — tenant-scoped rows only.",
      blockers: [],
    };
  }

  // Explicit fixture catalog for UI shell layout only — labeled, not LIVE evidence.
  return {
    ...fixture,
    found: true,
    available: false,
    entitlementActive,
    evidenceSource: "fixture_explicit",
    runtimeMode: "durable_blocked",
    stats: { ...zeroStats },
    capacityUsed: 0,
    v7: flags,
    privacy_note:
      "Rental center shell uses labeled fixture layout only. Counts are zero until durable schema + entitlement.",
    blockers: [
      ...(rentalDurableReady() ? [] : ["rental_durable_schema_missing"]),
      ...(entitlementActive ? [] : ["entitlement_inactive"]),
      "checkout_closed",
    ],
  };
}
