/**
 * Bedrift capacity read — authoritative license overview + capacity summary.
 * null capacity ≠ 0. Fail-closed when RPC unavailable.
 * Feature owner: CUSTOMER APP (Agent 7 module completion).
 */

import { createClient } from "@/lib/supabase/server";
import {
  getLicenseSubscriptionCenter,
  parseLicenseSubscriptionCenter,
} from "@/lib/license-management";
import type { CapacityStatus } from "@/lib/license-management";

export type BedriftCapacityRead =
  | {
      kind: "available";
      employeesActive: number | null;
      employeesCapacity: number | null;
      employeesAvailable: number | null;
      pendingInvitations: number | null;
      capacityStatus: CapacityStatus | string | null;
      planName: string | null;
      licenseStatus: string | null;
      renewalDate: string | null;
      purchaseCapacityHref: string | null;
      storeHref: string | null;
    }
  | { kind: "unavailable" };

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function loadBedriftCapacityRead(): Promise<BedriftCapacityRead> {
  try {
    const supabase = await createClient();
    const raw = await getLicenseSubscriptionCenter(supabase);
    const parsed = parseLicenseSubscriptionCenter(raw);
    if (!parsed || parsed.found === false) {
      return { kind: "unavailable" };
    }

    const overview = parsed.overview;
    const capacity = parsed.capacity;
    const appLicense = parsed.app_license;

    const employeesActive =
      asFiniteNumber(capacity?.active_employees) ??
      asFiniteNumber(overview?.employees_active);
    const employeesCapacity =
      asFiniteNumber(capacity?.total_capacity) ??
      asFiniteNumber(capacity?.included_capacity) ??
      (overview?.employees_capacity == null
        ? null
        : asFiniteNumber(overview.employees_capacity));
    const employeesAvailable =
      capacity?.available == null ? null : asFiniteNumber(capacity.available);
    const pendingInvitations =
      capacity?.pending_invitations == null
        ? null
        : asFiniteNumber(capacity.pending_invitations);

    const purchaseCapacityHref =
      typeof parsed.upgrade_center?.purchase_capacity_route === "string" &&
      parsed.upgrade_center.purchase_capacity_route.trim()
        ? parsed.upgrade_center.purchase_capacity_route.trim()
        : typeof parsed.routes?.store === "string" && parsed.routes.store.trim()
          ? parsed.routes.store.trim()
          : null;
    const storeHref =
      typeof parsed.routes?.store === "string" && parsed.routes.store.trim()
        ? parsed.routes.store.trim()
        : null;

    return {
      kind: "available",
      employeesActive,
      employeesCapacity,
      employeesAvailable,
      pendingInvitations,
      capacityStatus:
        typeof capacity?.capacity_status === "string" ? capacity.capacity_status : null,
      planName:
        typeof appLicense?.license_type === "string" && appLicense.license_type.trim()
          ? appLicense.license_type.trim()
          : typeof appLicense?.plan_key === "string" && appLicense.plan_key.trim()
            ? appLicense.plan_key.trim()
            : null,
      licenseStatus:
        typeof appLicense?.status === "string" && appLicense.status.trim()
          ? appLicense.status.trim()
          : null,
      renewalDate: overview?.renewal_date ?? appLicense?.renewal_date ?? null,
      purchaseCapacityHref,
      storeHref,
    };
  } catch {
    return { kind: "unavailable" };
  }
}
