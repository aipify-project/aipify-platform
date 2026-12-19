/**
 * Canonical Sales Partner commercial entitlement presentation states.
 * Transient Core/API failures must never be presented as UNLICENSED.
 * Feature owner: CUSTOMER APP (Agent 4) · contract shared with Agent 1 entitlement reads.
 */

export const COMMERCIAL_ENTITLEMENT_STATES = [
  "ACTIVE",
  "UNLICENSED",
  "LOADING",
  "ACTIVATION_PENDING",
  "EXPIRED",
  "TEMPORARILY_UNAVAILABLE",
] as const;

export type CommercialEntitlementState = (typeof COMMERCIAL_ENTITLEMENT_STATES)[number];

const TRANSIENT_LICENSE_REASONS = new Set([
  "service_role_unavailable",
  "rpc_error",
  "rpc_missing",
  "csp_backend_not_applied",
  "timeout",
  "panel_access_error",
  "network_error",
  "commercial_lane_timeout",
]);

const TRUE_MISSING_REASONS = new Set([
  "tenant_required",
  "commercial_license_missing",
  "not_licensed",
  "cross_tenant_forbidden",
  "forbidden",
  "unauthorized",
]);

export function isTransientLicenseFailureReason(reason: string | null | undefined): boolean {
  if (!reason) return false;
  const r = reason.trim().toLowerCase();
  if (TRANSIENT_LICENSE_REASONS.has(r)) return true;
  if (r.includes("timeout") || r.includes("fetch failed") || r.includes("network")) return true;
  return false;
}

export function classifyCommercialEntitlementState(input: {
  loading?: boolean;
  ready: boolean;
  mayOperate: boolean;
  reason?: string | null;
  licenseStatus?: string | null;
}): CommercialEntitlementState {
  if (input.loading) return "LOADING";
  if (!input.ready) {
    if (isTransientLicenseFailureReason(input.reason)) return "TEMPORARILY_UNAVAILABLE";
    if (TRUE_MISSING_REASONS.has((input.reason ?? "").trim().toLowerCase())) return "UNLICENSED";
    // Unknown closed reason — treat as temporary, never invent "buy again".
    return "TEMPORARILY_UNAVAILABLE";
  }
  if (input.mayOperate) return "ACTIVE";
  const status = (input.licenseStatus ?? "").toLowerCase();
  if (status === "expired") return "EXPIRED";
  if (status === "grace_period" || status === "missing") return "ACTIVATION_PENDING";
  if (status === "suspended") return "EXPIRED";
  return "ACTIVATION_PENDING";
}

export function entitlementStateAllowsOperate(state: CommercialEntitlementState): boolean {
  return state === "ACTIVE";
}

/** UI must not show "license required" / purchase CTA for these. */
export function entitlementStateIsFalseUnlicensedRisk(state: CommercialEntitlementState): boolean {
  return state === "TEMPORARILY_UNAVAILABLE" || state === "LOADING" || state === "ACTIVATION_PENDING";
}
