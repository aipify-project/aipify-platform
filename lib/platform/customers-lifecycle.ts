/**
 * Customer Center lifecycle scope helpers.
 * Organization list stays ordinary commercial customers by default;
 * Suspended and Archive tabs use explicit scopes from the same Core payload.
 */

import type { PlatformPortalCustomerRecord } from "@/lib/platform-portal/types";
import { isOperatingCustomerSuccessRecord } from "@/lib/platform-portal/customer-success-classification";

export type CustomerLifecycleScope = "ordinary" | "suspended" | "archived" | "all";

const SUSPENDED_CUSTOMER = new Set(["suspended"]);
const ARCHIVED_CUSTOMER = new Set(["archived", "cancelled", "canceled"]);
const SUSPENDED_SUBSCRIPTION = new Set(["suspended"]);
const ARCHIVED_SUBSCRIPTION = new Set(["cancelled", "canceled", "expired"]);

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when Core customer/subscription signals org-level suspension (not seller-role alone). */
export function isCustomerSuspended(row: PlatformPortalCustomerRecord): boolean {
  const customer = norm(row.customerStatus);
  const subscription = norm(row.subscriptionStatus);
  const license = norm(row.licenseServiceStatus);
  if (ARCHIVED_CUSTOMER.has(customer) || ARCHIVED_SUBSCRIPTION.has(subscription)) return false;
  return (
    SUSPENDED_CUSTOMER.has(customer) ||
    SUSPENDED_SUBSCRIPTION.has(subscription) ||
    license === "suspended"
  );
}

export function isCustomerArchived(row: PlatformPortalCustomerRecord): boolean {
  const customer = norm(row.customerStatus);
  const subscription = norm(row.subscriptionStatus);
  return ARCHIVED_CUSTOMER.has(customer) || ARCHIVED_SUBSCRIPTION.has(subscription);
}

export function matchesCustomerLifecycleScope(
  row: PlatformPortalCustomerRecord,
  scope: CustomerLifecycleScope,
): boolean {
  if (scope === "all") return true;
  const suspended = isCustomerSuspended(row);
  const archived = isCustomerArchived(row);
  if (scope === "suspended") return suspended && !archived;
  if (scope === "archived") return archived;
  // ordinary — commercial operating list
  return !suspended && !archived;
}

export function filterCustomersByLifecycleScope(
  rows: PlatformPortalCustomerRecord[],
  scope: CustomerLifecycleScope,
): PlatformPortalCustomerRecord[] {
  return rows.filter((row) => matchesCustomerLifecycleScope(row, scope));
}

/** Ordinary Organizations list excludes test/internal fixtures without deleting them. */
export function isOperatingRegistryCustomer(row: PlatformPortalCustomerRecord): boolean {
  return isOperatingCustomerSuccessRecord({
    customerKey: row.organizationSlug,
    companyName: row.legalName,
    organizationNumber: row.organizationNumber,
    lifecycleStatus: row.customerStatus,
  });
}

export function filterOperatingRegistryCustomers(
  rows: PlatformPortalCustomerRecord[],
  scope: CustomerLifecycleScope,
): PlatformPortalCustomerRecord[] {
  const scoped = filterCustomersByLifecycleScope(rows, scope);
  if (scope !== "ordinary") return scoped;
  return scoped.filter(isOperatingRegistryCustomer);
}

export function summarizeOperatingRegistryCustomers(rows: PlatformPortalCustomerRecord[]): {
  total: number;
  active: number;
  new30d: number;
  requiresAttention: number;
} {
  const operating = filterOperatingRegistryCustomers(rows, "ordinary");
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return {
    total: operating.length,
    active: operating.filter((row) => {
      const status = (row.customerStatus ?? "active").trim().toLowerCase();
      return status === "active" || status === "trial" || status === "trialing";
    }).length,
    new30d: operating.filter((row) => {
      if (!row.createdAt) return false;
      const created = Date.parse(row.createdAt);
      return Number.isFinite(created) && created >= cutoff;
    }).length,
    requiresAttention: operating.filter((row) => row.requiresAttention).length,
  };
}
