/**
 * Nav authorization for Sales Partner.
 * CSP partner identity OR operational tenant_commercial license (Agent 1 fulfillment).
 * Module flag alone must NEVER grant access without a valid commercial license.
 * Never invent licenses. Never trust client claims.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { userHasCspPartnerAccess } from "@/lib/certified-sales-partner/partner-access";
import { readSalesPartnerLicenseSnapshotsForOrganization } from "@/lib/commercial-billing-sales/read-license-snapshot-server";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license";

export type SalesPartnerNavAccessSource = "csp" | "tenant_commercial" | "none";

export type SalesPartnerNavAccess = {
  authorized: boolean;
  source: SalesPartnerNavAccessSource;
};

/**
 * Server-side: authorize Sales Partner APP nav from authoritative entitlement.
 * Order: CSP identity → commercial license snapshot (mayOperateProgram).
 */
export async function resolveSalesPartnerNavAccess(
  supabase: SupabaseClient,
  authUserId: string,
  tenantId: string | null | undefined,
): Promise<SalesPartnerNavAccess> {
  const csp = await userHasCspPartnerAccess(supabase, authUserId).catch(() => false);
  if (csp === true) {
    return { authorized: true, source: "csp" };
  }

  if (!tenantId) {
    return { authorized: false, source: "none" };
  }

  try {
    // Snapshot RPC is service_role-only; tenantId must already be session-resolved.
    const license = await readSalesPartnerLicenseSnapshotsForOrganization(tenantId);
    if (license.ready) {
      const commercial = license.snapshots.find((s) => s.program.kind === "tenant_commercial");
      if (commercial) {
        const access = resolveCommercialLicenseOperationalAccess(commercial);
        if (access.mayOperateProgram) {
          return { authorized: true, source: "tenant_commercial" };
        }
      }
    }
  } catch {
    // fail closed
  }

  return { authorized: false, source: "none" };
}
