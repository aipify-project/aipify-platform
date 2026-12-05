/**
 * Customer Center lifecycle scope helpers.
 * Organization list stays ordinary commercial customers by default;
 * Suspended and Archive tabs use explicit scopes from the same Core payload.
 */

import type { PlatformPortalCustomerRecord } from "@/lib/platform-portal/types";

export type CustomerLifecycleScope = "ordinary" | "suspended" | "archived" | "all";

const SUSPENDED_CUSTOMER = new Set(["suspended", "paused"]);
const ARCHIVED_CUSTOMER = new Set(["archived", "cancelled", "canceled"]);
const SUSPENDED_SUBSCRIPTION = new Set(["suspended", "paused"]);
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
    license === "paused" ||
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
