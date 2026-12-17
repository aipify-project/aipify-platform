/**
 * Agent 2 — effective module entitlement for APP navigation / route authorization.
 * Stored status=active is NOT enough; expiry and revoke must win.
 * Complements lib/commercial-billing-sales/entitlement.ts for tenant_modules-shaped rows.
 */

export type ModuleEntitlementRow = {
  moduleKey: string;
  status: string | null | undefined;
  /** ISO expiry. null/undefined = non-expiring only when status policy allows. */
  expiresAt?: string | null;
  enabled?: boolean | null;
};

export type EffectiveModuleAccess = {
  moduleKey: string;
  operational: boolean;
  reason:
    | "active"
    | "missing"
    | "disabled"
    | "expired"
    | "revoked"
    | "invalid_expiry";
};

function parseMs(iso: string | null | undefined): number | null {
  if (iso == null || iso === "") return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Resolve whether a tenant_modules-style row currently authorizes APP operation.
 * Fail closed: missing row, disabled, revoked, expired, or invalid expiry → not operational.
 */
export function resolveEffectiveModuleAccess(
  row: ModuleEntitlementRow | null | undefined,
  now: Date = new Date(),
): EffectiveModuleAccess {
  if (!row?.moduleKey) {
    return { moduleKey: "", operational: false, reason: "missing" };
  }
  const status = (row.status ?? "").trim().toLowerCase();
  if (row.enabled === false) {
    return { moduleKey: row.moduleKey, operational: false, reason: "disabled" };
  }
  if (status === "revoked" || status === "canceled" || status === "cancelled") {
    return { moduleKey: row.moduleKey, operational: false, reason: "revoked" };
  }
  if (status === "disabled" || status === "inactive" || status === "suspended") {
    return { moduleKey: row.moduleKey, operational: false, reason: "disabled" };
  }
  if (status === "expired") {
    return { moduleKey: row.moduleKey, operational: false, reason: "expired" };
  }

  const expiresAt = row.expiresAt;
  if (expiresAt != null && expiresAt !== "") {
    const until = parseMs(expiresAt);
    if (until == null) {
      return { moduleKey: row.moduleKey, operational: false, reason: "invalid_expiry" };
    }
    if (now.getTime() >= until) {
      return { moduleKey: row.moduleKey, operational: false, reason: "expired" };
    }
  }

  if (status === "active" || status === "trial" || status === "trialing" || status === "licensed") {
    return { moduleKey: row.moduleKey, operational: true, reason: "active" };
  }

  // Unknown / empty status with enabled!==false and unexpired → fail closed
  return { moduleKey: row.moduleKey, operational: false, reason: "disabled" };
}

/** True when any matching module key is currently operational for the tenant. */
export function hasOperationalModule(
  rows: readonly ModuleEntitlementRow[],
  moduleKey: string,
  now: Date = new Date(),
): boolean {
  const key = moduleKey.trim().toLowerCase();
  return rows.some((row) => {
    if ((row.moduleKey ?? "").trim().toLowerCase() !== key) return false;
    return resolveEffectiveModuleAccess(row, now).operational;
  });
}
