/**
 * Nav/module authorization for Sales Partner.
 * CSP partner identity OR operational tenant_commercial license (Agent 1 fulfillment).
 * Never invent licenses. Never trust client claims.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { userHasCspPartnerAccess } from "@/lib/certified-sales-partner/partner-access";
import { readSalesPartnerLicenseSnapshots } from "@/lib/commercial-billing-sales/license-snapshot";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license";
import { SALES_PARTNER_COMMERCIAL_PRODUCT_KEY } from "./constants";

export type SalesPartnerNavAccessSource = "csp" | "tenant_commercial" | "module" | "none";

export type SalesPartnerNavAccess = {
  authorized: boolean;
  source: SalesPartnerNavAccessSource;
};

/**
 * Server-side: authorize Sales Partner APP nav after confirmed entitlement.
 * Order: CSP identity → commercial license snapshot → tenant module flag.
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
    const license = await readSalesPartnerLicenseSnapshots(supabase, {
      organizationId: tenantId,
    });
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
    // fall through to module probe
  }

  try {
    const { data, error } = await supabase.rpc("is_tenant_module_enabled", {
      p_tenant_id: tenantId,
      p_module_key: SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
    });
    if (!error && data === true) {
      return { authorized: true, source: "module" };
    }
  } catch {
    // fail closed
  }

  return { authorized: false, source: "none" };
}
