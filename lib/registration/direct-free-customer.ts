export type DirectFreeCustomerEnsureResult = {
  ok: boolean;
  skipped: boolean;
  created: boolean;
  found: boolean;
  reason: string | null;
  customerId: string | null;
  organizationId: string | null;
  licenseId: string | null;
  plan: string | null;
  planState: string | null;
  domainCount: number | null;
  preservedPaid: boolean;
  customerDenied: boolean;
};

export const EMPTY_DIRECT_FREE_CUSTOMER: DirectFreeCustomerEnsureResult = {
  ok: false,
  skipped: false,
  created: false,
  found: false,
  reason: "unavailable",
  customerId: null,
  organizationId: null,
  licenseId: null,
  plan: null,
  planState: null,
  domainCount: null,
  preservedPaid: false,
  customerDenied: false,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asCount(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

export function parseDirectFreeCustomerResult(value: unknown): DirectFreeCustomerEnsureResult {
  const row = asRecord(value);
  if (!row) return EMPTY_DIRECT_FREE_CUSTOMER;
  return {
    ok: row.ok === true,
    skipped: row.skipped === true,
    created: row.created === true,
    found: row.found === true || Boolean(asString(row.customer_id)),
    reason: asString(row.reason),
    customerId: asString(row.customer_id),
    organizationId: asString(row.organization_id),
    licenseId: asString(row.license_id),
    plan: asString(row.plan),
    planState: asString(row.plan_state),
    domainCount: asCount(row.domain_count),
    preservedPaid: row.preserved_paid === true,
    customerDenied: row.customer_denied === true,
  };
}

export function isSellerContinuationPath(pathname: string | null | undefined): boolean {
  const path = (pathname ?? "").trim();
  return (
    path.startsWith("/app/growth-partner") ||
    path.startsWith("/app/sales-partner") ||
    path.startsWith("/seller-application") ||
    path.startsWith("/growth-partners") ||
    path.includes("/growth-partners")
  );
}

export function isActiveFreeKompisWebLicense(result: DirectFreeCustomerEnsureResult): boolean {
  return (
    result.found &&
    (result.plan ?? "").toLowerCase() === "free" &&
    (result.planState ?? "").toLowerCase() === "active"
  );
}
