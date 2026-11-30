/**
 * Sales Partner panel gate: CSP/growth AND/OR operational tenant_commercial.
 * Dual membership is allowed — APP /app/sales-partner prefers commercial when licensed.
 * Paid license present but not operational → deny (do not fall through to free CSP).
 * Fail-closed — never grants from client claims.
 */

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolvePartnersPortalServerAccess } from "@/lib/partners-portal/server-access";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { readTenantCommercialMembershipSummary } from "@/lib/sales-partner-commercial-product/tenant-membership-summary";
import {
  buildAppProgramContextSnapshot,
  buildGrowthPartnersProgram,
  buildSalesPartnerCommercialProgram,
  type AppProgramContextSnapshot,
  type AppProgramType,
} from "@/lib/app-portal/program-context";
import { resolveCommerceTenantContext } from "./resolve-tenant";

export type CommercialPanelAccess =
  | { kind: "unauthorized" }
  | { kind: "denied"; reason: string }
  | {
      kind: "allowed";
      /** Surface selected for this request (not a mutually exclusive identity). */
      source: "csp" | "growth" | "tenant_commercial";
      /** All authorized program types for this session. */
      authorizedSources: Array<"csp" | "growth" | "tenant_commercial">;
      userId: string;
      organizationId: string | null;
      maxActiveSellers: number | null;
      /** Active memberships with role=seller only (owners excluded). */
      activeSellerCount: number | null;
      pendingInvitationCount: number | null;
      licenseLevelKey: string | null;
      programId: string | null;
      programContext: AppProgramContextSnapshot;
    };

export type ResolveCommercialPanelAccessOptions = {
  /** Prefer tenant commercial for APP sales-partner hosts when dual membership. */
  prefer?: AppProgramType | "auto";
};

/**
 * Evaluate CSP/growth and commercial independently.
 * Prefer commercial for APP when both are authorized (explicit route context).
 */
export const resolveCommercialPanelAccess = cache(
  async (
    options: ResolveCommercialPanelAccessOptions = {},
  ): Promise<CommercialPanelAccess> => {
    try {
      const supabase = await createClient();
      const user = await getAuthenticatedUserFromSession(supabase);
      if (!user) return { kind: "unauthorized" };

      const portal = await resolvePartnersPortalServerAccess();
      const cspAllowed = portal.kind === "allowed";
      const cspUnauthorized = portal.kind === "unauthorized";
      const cspSource: "csp" | "growth" | null = cspAllowed
        ? portal.source === "growth"
          ? "growth"
          : "csp"
        : null;

      let commercialOrgId: string | null = null;
      let commercialMayOperate = false;
      let commercialReady = false;
      let commercialNotOperational = false;
      let maxActiveSellers: number | null = null;
      let activeSellerCount: number | null = null;
      let pendingInvitationCount: number | null = null;
      let licenseLevelKey: string | null = null;
      let programId: string | null = null;

      const tenant = await resolveCommerceTenantContext(supabase);
      if (tenant?.organizationId) {
        commercialOrgId = tenant.organizationId;
        const commercial = await readTenantCommercialLicenseForOwner(tenant.organizationId);
        commercialReady = commercial.ready;
        if (commercial.ready && commercial.mayOperate) {
          commercialMayOperate = true;
          const snapshot = commercial.snapshot;
          const resolvedProgramId = snapshot.program.programId;
          programId = resolvedProgramId;
          maxActiveSellers = snapshot.maxActiveSellers;
          licenseLevelKey = snapshot.licenseLevelKey;
          const membership = await readTenantCommercialMembershipSummary({
            organizationId: tenant.organizationId,
            programId: resolvedProgramId,
            snapshotActiveMembershipCount: snapshot.activeSellerCount,
            maxActiveSellers: snapshot.maxActiveSellers,
          });
          activeSellerCount = membership?.activeSellerCount ?? 0;
          pendingInvitationCount = membership?.pendingInvitationCount ?? 0;
        } else if (commercial.ready && !commercial.mayOperate) {
          commercialNotOperational = true;
        }
      }

      // Paid license present but not operational — do not fall through to free CSP plane
      // for APP commercial preference. Growth Partners still listed when CSP authorized.
      if (commercialNotOperational && !cspAllowed) {
        return { kind: "denied", reason: "commercial_license_not_operational" };
      }

      const programs = [
        buildGrowthPartnersProgram({ authorized: cspAllowed }),
        commercialOrgId
          ? buildSalesPartnerCommercialProgram({
              organizationId: commercialOrgId,
              mayOperate: commercialMayOperate,
              ready: commercialReady,
              programId,
            })
          : null,
      ].filter((p): p is NonNullable<typeof p> => Boolean(p));

      const programContext = buildAppProgramContextSnapshot({
        organizationId: commercialOrgId,
        programs,
      });

      const authorizedSources: Array<"csp" | "growth" | "tenant_commercial"> = [];
      if (cspSource) authorizedSources.push(cspSource);
      if (commercialMayOperate) authorizedSources.push("tenant_commercial");

      if (authorizedSources.length === 0) {
        if (cspUnauthorized && !commercialOrgId) return { kind: "unauthorized" };
        if (commercialNotOperational) {
          return { kind: "denied", reason: "commercial_license_not_operational" };
        }
        return { kind: "denied", reason: "csp_partner_or_commercial_license_required" };
      }

      const prefer = options.prefer ?? "auto";
      let source: "csp" | "growth" | "tenant_commercial";
      if (
        (prefer === "sales_partner_commercial" || prefer === "auto") &&
        commercialMayOperate
      ) {
        source = "tenant_commercial";
      } else if (prefer === "growth_partners" && cspSource) {
        source = cspSource;
      } else if (commercialMayOperate) {
        source = "tenant_commercial";
      } else if (cspSource) {
        source = cspSource;
      } else {
        return { kind: "denied", reason: "csp_partner_or_commercial_license_required" };
      }

      return {
        kind: "allowed",
        source,
        authorizedSources,
        userId: user.id,
        organizationId: source === "tenant_commercial" ? commercialOrgId : null,
        maxActiveSellers: source === "tenant_commercial" ? maxActiveSellers : null,
        activeSellerCount: source === "tenant_commercial" ? activeSellerCount : null,
        pendingInvitationCount:
          source === "tenant_commercial" ? pendingInvitationCount : null,
        licenseLevelKey: source === "tenant_commercial" ? licenseLevelKey : null,
        programId: source === "tenant_commercial" ? programId : null,
        programContext,
      };
    } catch {
      return { kind: "denied", reason: "panel_access_error" };
    }
  },
);
