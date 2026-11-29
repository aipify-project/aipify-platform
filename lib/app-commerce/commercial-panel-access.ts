/**
 * Sales Partner panel gate: CSP partner OR operational tenant_commercial license.
 * Fail-closed — never grants from client claims.
 */

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolvePartnersPortalServerAccess } from "@/lib/partners-portal/server-access";
import { readSalesPartnerLicenseSnapshotsForOrganization } from "@/lib/commercial-billing-sales/read-license-snapshot-server";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license";
import { resolveCommerceTenantContext } from "./resolve-tenant";

export type CommercialPanelAccess =
  | { kind: "unauthorized" }
  | { kind: "denied"; reason: string }
  | {
      kind: "allowed";
      source: "csp" | "growth" | "tenant_commercial";
      userId: string;
      organizationId: string | null;
      maxActiveSellers: number | null;
      licenseLevelKey: string | null;
      /** Commercial program id from Core license snapshot — never invent. */
      programId: string | null;
    };

/**
 * Panel access: existing CSP/growth portal OR active commercial license for tenant.
 */
export const resolveCommercialPanelAccess = cache(async (): Promise<CommercialPanelAccess> => {
  const portal = await resolvePartnersPortalServerAccess();
  if (portal.kind === "unauthorized") return { kind: "unauthorized" };
  if (portal.kind === "allowed") {
    return {
      kind: "allowed",
      source: portal.source,
      userId: portal.userId,
      organizationId: null,
      maxActiveSellers: null,
      licenseLevelKey: null,
      programId: null,
    };
  }

  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return { kind: "unauthorized" };

    const tenant = await resolveCommerceTenantContext(supabase);
    if (!tenant?.organizationId) {
      return { kind: "denied", reason: "csp_partner_or_commercial_license_required" };
    }

    // Snapshot RPC is service_role-only; organizationId from session tenant context only.
    const license = await readSalesPartnerLicenseSnapshotsForOrganization(tenant.organizationId);
    if (!license.ready || license.snapshots.length === 0) {
      return { kind: "denied", reason: "csp_partner_or_commercial_license_required" };
    }

    const commercial = license.snapshots.find((s) => s.program.kind === "tenant_commercial");
    if (!commercial) {
      return { kind: "denied", reason: "commercial_license_missing" };
    }

    const access = resolveCommercialLicenseOperationalAccess(commercial);
    if (!access.mayOperateProgram) {
      return {
        kind: "denied",
        reason: access.failClosedReason ?? "commercial_license_not_operational",
      };
    }

    return {
      kind: "allowed",
      source: "tenant_commercial",
      userId: user.id,
      organizationId: tenant.organizationId,
      maxActiveSellers: commercial.maxActiveSellers,
      licenseLevelKey: commercial.licenseLevelKey,
      programId: commercial.program.programId,
    };
  } catch {
    return { kind: "denied", reason: "panel_access_error" };
  }
});
