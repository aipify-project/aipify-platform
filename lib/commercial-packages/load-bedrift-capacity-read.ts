/**
 * Bedrift capacity read — authoritative license overview only.
 * null capacity ≠ 0. Fail-closed when RPC unavailable.
 * Feature owner: CUSTOMER APP.
 */

import { createClient } from "@/lib/supabase/server";
import {
  getLicenseSubscriptionCenter,
  parseLicenseSubscriptionCenter,
} from "@/lib/license-management";

export type BedriftCapacityRead =
  | {
      kind: "available";
      employeesActive: number | null;
      employeesCapacity: number | null;
      renewalDate: string | null;
    }
  | { kind: "unavailable" };

export async function loadBedriftCapacityRead(): Promise<BedriftCapacityRead> {
  try {
    const supabase = await createClient();
    const raw = await getLicenseSubscriptionCenter(supabase);
    const parsed = parseLicenseSubscriptionCenter(raw);
    if (!parsed || parsed.found === false || !parsed.overview) {
      return { kind: "unavailable" };
    }
    const overview = parsed.overview;
    return {
      kind: "available",
      employeesActive:
        typeof overview.employees_active === "number" ? overview.employees_active : null,
      employeesCapacity:
        overview.employees_capacity == null ? null : overview.employees_capacity,
      renewalDate: overview.renewal_date ?? null,
    };
  } catch {
    return { kind: "unavailable" };
  }
}
