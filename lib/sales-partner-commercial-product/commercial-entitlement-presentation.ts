/**
 * Pure presentation of paid Sales Partner commercial entitlement for APP surfaces.
 * Distinguishes licensed / suspended / expired / absent / unknown — never invents zeros.
 */

import type { SalesPartnerLicenseSnapshot } from "@/lib/sales-partner-commercial-license";
import type { TenantCommercialLicenseRead } from "./commercial-license-read";

export type CommercialProductOwnership = "licensed" | "not_licensed" | "unknown";

export type CommercialCapacityMeter = {
  /** Null when capacity is unknown — never coerce to 0. */
  used: number | null;
  max: number | null;
  state: "meter" | "unknown";
  status: string | null;
  licenseLevelKey: string | null;
};

export type CommercialEntitlementPresentation = {
  ownership: CommercialProductOwnership;
  capacity: CommercialCapacityMeter;
  /** True when Core answered with an operational tenant_commercial license. */
  mayOperate: boolean;
};

const UNKNOWN_CAPACITY: CommercialCapacityMeter = {
  used: null,
  max: null,
  state: "unknown",
  status: null,
  licenseLevelKey: null,
};

function capacityFromSnapshot(snapshot: SalesPartnerLicenseSnapshot): CommercialCapacityMeter {
  const max = snapshot.maxActiveSellers;
  const used = snapshot.activeSellerCount;
  if (max == null || max < 0 || used < 0) {
    return {
      used: used >= 0 ? used : null,
      max: null,
      state: "unknown",
      status: snapshot.status,
      licenseLevelKey: snapshot.licenseLevelKey,
    };
  }
  return {
    used,
    max,
    state: "meter",
    status: snapshot.status,
    licenseLevelKey: snapshot.licenseLevelKey,
  };
}

/**
 * Map a Core commercial license read into APP ownership + capacity presentation.
 */
export function presentCommercialEntitlement(
  read: TenantCommercialLicenseRead,
): CommercialEntitlementPresentation {
  if (!read.ready) {
    const ownership: CommercialProductOwnership =
      read.reason === "service_role_unavailable" ||
      read.reason === "rpc_error" ||
      read.reason === "rpc_missing" ||
      read.reason === "csp_backend_not_applied"
        ? "unknown"
        : read.reason === "tenant_required"
          ? "not_licensed"
          : "not_licensed";
    return {
      ownership,
      capacity: UNKNOWN_CAPACITY,
      mayOperate: false,
    };
  }

  if (!read.mayOperate) {
    // Suspended / expired / non-operational — show capacity if Core provided it, never mark licensed.
    return {
      ownership: "not_licensed",
      capacity: capacityFromSnapshot(read.snapshot),
      mayOperate: false,
    };
  }

  return {
    ownership: "licensed",
    capacity: capacityFromSnapshot(read.snapshot),
    mayOperate: true,
  };
}

/** CSP-only actors must never receive commercial ownership from this helper. */
export function commercialOwnershipNeverFromCsp(): CommercialProductOwnership {
  return "not_licensed";
}
