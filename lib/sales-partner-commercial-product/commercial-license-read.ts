/**
 * Server-side Sales Partner tenant_commercial license read.
 *
 * Core grants EXECUTE on get_sales_partner_program_license_snapshot to service_role only
 * (anon/authenticated remain revoked by design). APP must therefore call the snapshot via
 * the service-role client AFTER the tenant id is resolved from authenticated org context —
 * never from a client-supplied id.
 *
 * Fail-closed. Never invent licenses. Never treat CSP identity as paid product ownership.
 */

import { readSalesPartnerLicenseSnapshots } from "@/lib/commercial-billing-sales/license-snapshot";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license";
import type { SalesPartnerLicenseSnapshot } from "@/lib/sales-partner-commercial-license";

export type TenantCommercialLicenseRead =
  | {
      ready: true;
      mayOperate: boolean;
      snapshot: SalesPartnerLicenseSnapshot;
    }
  | {
      ready: false;
      mayOperate: false;
      reason: string;
    };

function closed(reason: string): TenantCommercialLicenseRead {
  return { ready: false, mayOperate: false, reason };
}

/**
 * Read the operational tenant_commercial license for a server-resolved owner tenant.
 */
export async function readTenantCommercialLicenseForOwner(
  ownerTenantId: string | null | undefined,
): Promise<TenantCommercialLicenseRead> {
  const orgId = typeof ownerTenantId === "string" ? ownerTenantId.trim() : "";
  if (!orgId) return closed("tenant_required");

  let admin;
  try {
    const { createServiceRoleClient } = await import("@/lib/supabase/service-role");
    admin = createServiceRoleClient();
  } catch {
    return closed("service_role_unavailable");
  }

  try {
    const license = await readSalesPartnerLicenseSnapshots(admin, {
      organizationId: orgId,
    });
    if (!license.ready) {
      return closed(license.reason);
    }
    const commercial = license.snapshots.find((s) => s.program.kind === "tenant_commercial");
    if (!commercial) {
      return closed("commercial_license_missing");
    }
    const access = resolveCommercialLicenseOperationalAccess(commercial);
    return {
      ready: true,
      mayOperate: access.mayOperateProgram === true,
      snapshot: commercial,
    };
  } catch {
    return closed("rpc_error");
  }
}
