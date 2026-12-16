/**
 * Near-limit employee capacity opportunity for Kompis Bedrift dashboard.
 * Uses Core capacity reads only — never invents prices or seats.
 * Feature owner: CUSTOMER APP (Agent 7). Checkout remains Agent 1.
 */

import { subscriptionTabHref } from "@/lib/commercial-packages/subscription-tabs";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { BedriftCapacityRead } from "@/lib/commercial-packages/load-bedrift-capacity-read";

export type BedriftCapacityOpportunity = {
  active: number;
  capacity: number;
  available: number | null;
  href: string;
  severity: "near" | "full" | "upgrade_required";
};

function resolveUpgradeHref(capacity: Extract<BedriftCapacityRead, { kind: "available" }>): string {
  if (capacity.purchaseCapacityHref) return capacity.purchaseCapacityHref;
  if (capacity.storeHref) return capacity.storeHref;
  return subscriptionTabHref("capacity") || FOUNDATION_NAV_BINDINGS.accountSubscription;
}

/**
 * Returns an upgrade opportunity only when Core reports near/full capacity
 * or when active/capacity math proves remaining seats are scarce.
 */
export function resolveBedriftCapacityOpportunity(
  capacity: BedriftCapacityRead,
): BedriftCapacityOpportunity | null {
  if (capacity.kind !== "available") return null;
  const active = capacity.employeesActive;
  const seats = capacity.employeesCapacity;
  if (typeof active !== "number" || typeof seats !== "number" || seats <= 0) {
    return null;
  }

  const remaining =
    typeof capacity.employeesAvailable === "number"
      ? capacity.employeesAvailable
      : Math.max(seats - active, 0);
  const status = (capacity.capacityStatus ?? "").toLowerCase();

  let severity: BedriftCapacityOpportunity["severity"] | null = null;
  if (status === "upgrade_required" || status === "full" || remaining <= 0) {
    severity = status === "upgrade_required" ? "upgrade_required" : "full";
  } else if (status === "near_capacity" || remaining <= 1 || active / seats >= 0.8) {
    severity = "near";
  }

  if (!severity) return null;

  return {
    active,
    capacity: seats,
    available: remaining,
    href: resolveUpgradeHref(capacity),
    severity,
  };
}
