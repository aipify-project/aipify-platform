/**
 * Sales Partner panel gate: operational tenant_commercial license OR CSP/growth partner.
 * Paid APP owners must never be trapped on the free CSP plane.
 * Fail-closed — never grants from client claims.
 */

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolvePartnersPortalServerAccess } from "@/lib/partners-portal/server-access";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { readTenantCommercialMembershipSummary } from "@/lib/sales-partner-commercial-product/tenant-membership-summary";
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
      /** Active memberships with role=seller only (owners excluded). */
      activeSellerCount: number | null;
      pendingInvitationCount: number | null;
      licenseLevelKey: string | null;
      /** Commercial program id from Core license snapshot — never invent. */
      programId: string | null;
    };

/**
 * Prefer operational tenant_commercial when the session org has a live license.
 * Paid license present but not operational → deny (do not fall through to CSP).
 * CSP/growth remains available for free Aipify partners without a paid program.
 */
export const resolveCommercialPanelAccess = cache(async (): Promise<CommercialPanelAccess> => {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return { kind: "unauthorized" };

    const tenant = await resolveCommerceTenantContext(supabase);
    if (tenant?.organizationId) {
      const commercial = await readTenantCommercialLicenseForOwner(tenant.organizationId);
      if (commercial.ready && commercial.mayOperate) {
        const programId = commercial.snapshot.program.programId;
        const membership = await readTenantCommercialMembershipSummary({
          organizationId: tenant.organizationId,
          programId,
          snapshotActiveMembershipCount: commercial.snapshot.activeSellerCount,
          maxActiveSellers: commercial.snapshot.maxActiveSellers,
        });

        return {
          kind: "allowed",
          source: "tenant_commercial",
          userId: user.id,
          organizationId: tenant.organizationId,
          maxActiveSellers: commercial.snapshot.maxActiveSellers,
          activeSellerCount: membership?.activeSellerCount ?? 0,
          pendingInvitationCount: membership?.pendingInvitationCount ?? 0,
          licenseLevelKey: commercial.snapshot.licenseLevelKey,
          programId,
        };
      }
      // Paid license present but not operational — do not fall through to free CSP plane.
      if (commercial.ready && !commercial.mayOperate) {
        return { kind: "denied", reason: "commercial_license_not_operational" };
      }
    }

    const portal = await resolvePartnersPortalServerAccess();
    if (portal.kind === "unauthorized") return { kind: "unauthorized" };
    if (portal.kind === "allowed") {
      return {
        kind: "allowed",
        source: portal.source,
        userId: portal.userId,
        organizationId: null,
        maxActiveSellers: null,
        activeSellerCount: null,
        pendingInvitationCount: null,
        licenseLevelKey: null,
        programId: null,
      };
    }

    return { kind: "denied", reason: "csp_partner_or_commercial_license_required" };
  } catch {
    return { kind: "denied", reason: "panel_access_error" };
  }
});
