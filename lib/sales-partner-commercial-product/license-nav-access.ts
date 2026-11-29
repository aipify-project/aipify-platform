/**
 * Nav authorization for Sales Partner.
 * CSP partner identity OR operational tenant_commercial license (Agent 1 fulfillment).
 * Module flag alone must NEVER grant access without a valid commercial license.
 * Never invent licenses. Never trust client claims.
 *
 * Commercial snapshot EXECUTE is service_role-only — see commercial-license-read.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { userHasCspPartnerAccess } from "@/lib/certified-sales-partner/partner-access";
import { readTenantCommercialLicenseForOwner } from "./commercial-license-read";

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
    const commercial = await readTenantCommercialLicenseForOwner(tenantId);
    if (commercial.ready && commercial.mayOperate) {
      return { authorized: true, source: "tenant_commercial" };
    }
  } catch {
    // fail closed
  }

  return { authorized: false, source: "none" };
}

/**
 * Mine produkter / subscription ownership — paid tenant_commercial only.
 * CSP Growth Partner identity must never mark the commercial product as licensed.
 */
export async function resolveSalesPartnerCommercialProductAccess(
  tenantId: string | null | undefined,
): Promise<"licensed" | "not_licensed" | "unknown"> {
  if (!tenantId) return "not_licensed";
  try {
    const commercial = await readTenantCommercialLicenseForOwner(tenantId);
    if (!commercial.ready) {
      if (
        commercial.reason === "service_role_unavailable" ||
        commercial.reason === "rpc_error" ||
        commercial.reason === "rpc_missing" ||
        commercial.reason === "csp_backend_not_applied"
      ) {
        return "unknown";
      }
      return "not_licensed";
    }
    return commercial.mayOperate ? "licensed" : "not_licensed";
  } catch {
    return "unknown";
  }
}
