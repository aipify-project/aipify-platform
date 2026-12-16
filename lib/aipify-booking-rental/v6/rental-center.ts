/**
 * Rental APP center payload — fixture until durable schema + entitlement.
 */

import {
  buildFixtureRentalCenter,
  type AipifyRentalCenter,
} from "@/lib/aipify-rental-engine/fixture-center";
import {
  buildV6OperationalSnapshot,
  resolveRentalRuntimeMode,
  type ProductRuntimeMode,
} from "./operational-status";

export type AipifyRentalCenterV6 = Omit<AipifyRentalCenter, "runtimeMode"> & {
  found: true;
  runtimeMode: ProductRuntimeMode;
  operational: ReturnType<typeof buildV6OperationalSnapshot>;
  privacy_note: string;
};

export function buildRentalCenterResponse(input?: {
  entitlementActive?: boolean;
  rentalDurableSchemaVerified?: boolean;
}): AipifyRentalCenterV6 {
  const entitlementActive = Boolean(input?.entitlementActive);
  const rentalDurableSchemaVerified = Boolean(input?.rentalDurableSchemaVerified);
  const fixture = buildFixtureRentalCenter();
  const runtimeMode = resolveRentalRuntimeMode({
    entitlementActive,
    rentalDurableSchemaVerified,
  });
  const operational = buildV6OperationalSnapshot({
    rentalEntitlementActive: entitlementActive,
    rentalDurableSchemaVerified,
    bookingEntitlementActive: false,
  });

  return {
    ...fixture,
    available: true,
    entitlementActive,
    found: true,
    runtimeMode,
    operational,
    privacy_note:
      "Rental operational data stays tenant-scoped. Fixture mode is not Production activation.",
  };
}
