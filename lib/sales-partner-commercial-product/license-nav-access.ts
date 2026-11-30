/**
 * Nav authorization for Sales Partner / Growth Partners.
 * CSP partner identity AND/OR operational tenant_commercial license.
 * Dual membership is allowed — programs stay independent.
 * Never invent licenses. Never trust client claims.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { userHasCspPartnerAccess } from "@/lib/certified-sales-partner/partner-access";
import { readTenantCommercialLicenseForOwner } from "./commercial-license-read";

export type SalesPartnerNavAccessSource = "csp" | "tenant_commercial" | "both" | "none";

export type SalesPartnerNavAccess = {
  /** True when either Growth Partners or commercial Sales Partner is authorized. */
  authorized: boolean;
  growthAuthorized: boolean;
  commercialAuthorized: boolean;
  source: SalesPartnerNavAccessSource;
};

/**
 * Server-side: authorize partner programs from authoritative entitlement.
 * Evaluate CSP and commercial independently.
 */
export async function resolveSalesPartnerNavAccess(
  supabase: SupabaseClient,
  authUserId: string,
  tenantId: string | null | undefined,
): Promise<SalesPartnerNavAccess> {
  const growthAuthorized =
    (await userHasCspPartnerAccess(supabase, authUserId).catch(() => false)) === true;

  let commercialAuthorized = false;
  if (tenantId) {
    try {
      const read = await readTenantCommercialLicenseForOwner(tenantId);
      commercialAuthorized = read.ready && read.mayOperate;
    } catch {
      // fail closed for commercial path only
    }
  }

  if (growthAuthorized && commercialAuthorized) {
    return {
      authorized: true,
      growthAuthorized: true,
      commercialAuthorized: true,
      source: "both",
    };
  }
  if (commercialAuthorized) {
    return {
      authorized: true,
      growthAuthorized: false,
      commercialAuthorized: true,
      source: "tenant_commercial",
    };
  }
  if (growthAuthorized) {
    return {
      authorized: true,
      growthAuthorized: true,
      commercialAuthorized: false,
      source: "csp",
    };
  }
  return {
    authorized: false,
    growthAuthorized: false,
    commercialAuthorized: false,
    source: "none",
  };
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
      const { classifyCommercialEntitlementState } = await import(
        "./commercial-entitlement-state"
      );
      const state = classifyCommercialEntitlementState({
        ready: false,
        mayOperate: false,
        reason: commercial.reason,
      });
      return state === "TEMPORARILY_UNAVAILABLE" ? "unknown" : "not_licensed";
    }
    return commercial.mayOperate ? "licensed" : "not_licensed";
  } catch {
    return "unknown";
  }
}
