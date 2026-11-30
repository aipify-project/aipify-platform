/**
 * Sales Partner panel gate: CSP/growth AND/OR operational tenant_commercial.
 * Dual membership is allowed — APP /app/sales-partner prefers commercial when licensed.
 * Transient Core failures → TEMPORARILY_UNAVAILABLE (never false UNLICENSED).
 * Fail-closed authorization — never grants from client claims.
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
import {
  classifyCommercialEntitlementState,
  type CommercialEntitlementState,
} from "@/lib/sales-partner-commercial-product/commercial-entitlement-state";
import { resolveCommerceOrganizationId } from "./resolve-tenant";

export type CommercialPanelAccess =
  | { kind: "unauthorized" }
  | {
      kind: "denied";
      reason: string;
      entitlementState: CommercialEntitlementState;
    }
  | {
      kind: "unavailable";
      reason: string;
      entitlementState: "TEMPORARILY_UNAVAILABLE" | "LOADING";
    }
  | {
      kind: "allowed";
      /** Surface selected for this request (not a mutually exclusive identity). */
      source: "csp" | "growth" | "tenant_commercial";
      /** All authorized program types for this session. */
      authorizedSources: Array<"csp" | "growth" | "tenant_commercial">;
      userId: string;
      organizationId: string | null;
      maxActiveSellers: number | null;
      activeSellerCount: number | null;
      pendingInvitationCount: number | null;
      licenseLevelKey: string | null;
      programId: string | null;
      programContext: AppProgramContextSnapshot;
      entitlementState: CommercialEntitlementState;
    };

export type ResolveCommercialPanelAccessOptions = {
  /** Prefer tenant commercial for APP sales-partner hosts when dual membership. */
  prefer?: AppProgramType | "auto";
  /**
   * Membership seat counts are secondary — off by default on the layout gate
   * to avoid a sequential service-role waterfall on every navigation.
   */
  includeMembershipSummary?: boolean;
};

async function resolveCommercialLane(supabase: Awaited<ReturnType<typeof createClient>>): Promise<{
  organizationId: string | null;
  entitlementState: CommercialEntitlementState;
  mayOperate: boolean;
  ready: boolean;
  reason: string | null;
  maxActiveSellers: number | null;
  licenseLevelKey: string | null;
  programId: string | null;
  licenseStatus: string | null;
  activeSellerCount: number | null;
  pendingInvitationCount: number | null;
}> {
  const empty = {
    organizationId: null as string | null,
    entitlementState: "UNLICENSED" as CommercialEntitlementState,
    mayOperate: false,
    ready: false,
    reason: "tenant_required" as string | null,
    maxActiveSellers: null as number | null,
    licenseLevelKey: null as string | null,
    programId: null as string | null,
    licenseStatus: null as string | null,
    activeSellerCount: null as number | null,
    pendingInvitationCount: null as number | null,
  };

  try {
    const tenant = await resolveCommerceOrganizationId(supabase);
    if (!tenant?.organizationId) {
      return { ...empty, entitlementState: "UNLICENSED", reason: "tenant_required" };
    }

    const commercial = await readTenantCommercialLicenseForOwner(tenant.organizationId);
    if (!commercial.ready) {
      const entitlementState = classifyCommercialEntitlementState({
        ready: false,
        mayOperate: false,
        reason: commercial.reason,
      });
      return {
        ...empty,
        organizationId: tenant.organizationId,
        entitlementState,
        reason: commercial.reason,
      };
    }

    const entitlementState = classifyCommercialEntitlementState({
      ready: true,
      mayOperate: commercial.mayOperate,
      licenseStatus: commercial.snapshot.status,
    });

    return {
      organizationId: tenant.organizationId,
      entitlementState,
      mayOperate: commercial.mayOperate,
      ready: true,
      reason: commercial.mayOperate ? null : commercial.snapshot.status,
      maxActiveSellers: commercial.snapshot.maxActiveSellers,
      licenseLevelKey: commercial.snapshot.licenseLevelKey,
      programId: commercial.snapshot.program.programId,
      licenseStatus: commercial.snapshot.status,
      activeSellerCount: null,
      pendingInvitationCount: null,
    };
  } catch {
    return {
      ...empty,
      entitlementState: "TEMPORARILY_UNAVAILABLE",
      reason: "panel_access_error",
    };
  }
}

type PreferKey = "auto" | "sales_partner_commercial" | "growth_partners";

/**
 * Cached core resolution — primitive cache key so layout + page share one gate
 * (object options previously busted React cache and doubled entitlement RPCs).
 */
const resolveCommercialPanelAccessCached = cache(
  async (
    preferKey: PreferKey,
    includeMembershipSummary: boolean,
  ): Promise<CommercialPanelAccess> => {
    try {
      const supabase = await createClient();
      const user = await getAuthenticatedUserFromSession(supabase);
      if (!user) return { kind: "unauthorized" };

      // Parallel lanes — commercial license must not wait on Growth/CSP portal RPCs.
      const [portal, commercialLane] = await Promise.all([
        resolvePartnersPortalServerAccess().catch(() => ({ kind: "denied" as const })),
        resolveCommercialLane(supabase),
      ]);

      const cspAllowed = portal.kind === "allowed";
      const cspUnauthorized = portal.kind === "unauthorized";
      const cspSource: "csp" | "growth" | null = cspAllowed
        ? portal.source === "growth"
          ? "growth"
          : "csp"
        : null;

      let activeSellerCount = commercialLane.activeSellerCount;
      let pendingInvitationCount = commercialLane.pendingInvitationCount;

      if (
        includeMembershipSummary &&
        commercialLane.mayOperate &&
        commercialLane.organizationId &&
        commercialLane.programId
      ) {
        const membership = await readTenantCommercialMembershipSummary({
          organizationId: commercialLane.organizationId,
          programId: commercialLane.programId,
          maxActiveSellers: commercialLane.maxActiveSellers,
        });
        activeSellerCount = membership?.activeSellerCount ?? 0;
        pendingInvitationCount = membership?.pendingInvitationCount ?? 0;
      }

      const programs = [
        buildGrowthPartnersProgram({ authorized: cspAllowed }),
        commercialLane.organizationId
          ? buildSalesPartnerCommercialProgram({
              organizationId: commercialLane.organizationId,
              mayOperate: commercialLane.mayOperate,
              ready: commercialLane.ready,
              programId: commercialLane.programId,
            })
          : null,
      ].filter((p): p is NonNullable<typeof p> => Boolean(p));

      const programContext = buildAppProgramContextSnapshot({
        organizationId: commercialLane.organizationId,
        programs,
      });

      const authorizedSources: Array<"csp" | "growth" | "tenant_commercial"> = [];
      if (cspSource) authorizedSources.push(cspSource);
      if (commercialLane.mayOperate) authorizedSources.push("tenant_commercial");

      if (authorizedSources.length === 0) {
        if (cspUnauthorized && !commercialLane.organizationId) return { kind: "unauthorized" };

        if (
          commercialLane.entitlementState === "TEMPORARILY_UNAVAILABLE" ||
          commercialLane.entitlementState === "LOADING"
        ) {
          return {
            kind: "unavailable",
            reason: commercialLane.reason ?? "temporarily_unavailable",
            entitlementState: commercialLane.entitlementState,
          };
        }

        if (
          commercialLane.entitlementState === "EXPIRED" ||
          commercialLane.entitlementState === "ACTIVATION_PENDING"
        ) {
          return {
            kind: "denied",
            reason:
              commercialLane.entitlementState === "EXPIRED"
                ? "commercial_license_expired"
                : "commercial_license_not_operational",
            entitlementState: commercialLane.entitlementState,
          };
        }

        return {
          kind: "denied",
          reason: "csp_partner_or_commercial_license_required",
          entitlementState: "UNLICENSED",
        };
      }

      let source: "csp" | "growth" | "tenant_commercial";
      if (
        (preferKey === "sales_partner_commercial" || preferKey === "auto") &&
        commercialLane.mayOperate
      ) {
        source = "tenant_commercial";
      } else if (preferKey === "growth_partners" && cspSource) {
        source = cspSource;
      } else if (commercialLane.mayOperate) {
        source = "tenant_commercial";
      } else if (cspSource) {
        source = cspSource;
      } else {
        return {
          kind: "denied",
          reason: "csp_partner_or_commercial_license_required",
          entitlementState: commercialLane.entitlementState,
        };
      }

      return {
        kind: "allowed",
        source,
        authorizedSources,
        userId: user.id,
        organizationId: source === "tenant_commercial" ? commercialLane.organizationId : null,
        maxActiveSellers: source === "tenant_commercial" ? commercialLane.maxActiveSellers : null,
        activeSellerCount: source === "tenant_commercial" ? activeSellerCount : null,
        pendingInvitationCount:
          source === "tenant_commercial" ? pendingInvitationCount : null,
        licenseLevelKey: source === "tenant_commercial" ? commercialLane.licenseLevelKey : null,
        programId: source === "tenant_commercial" ? commercialLane.programId : null,
        programContext,
        entitlementState:
          source === "tenant_commercial" ? commercialLane.entitlementState : "ACTIVE",
      };
    } catch {
      return {
        kind: "unavailable",
        reason: "panel_access_error",
        entitlementState: "TEMPORARILY_UNAVAILABLE",
      };
    }
  },
);

/**
 * Evaluate CSP/growth and commercial independently in parallel.
 * Prefer commercial for APP when both are authorized.
 * Never interpret timeout/RPC failure as a missing paid license.
 */
export async function resolveCommercialPanelAccess(
  options: ResolveCommercialPanelAccessOptions = {},
): Promise<CommercialPanelAccess> {
  const preferRaw = options.prefer ?? "auto";
  const preferKey: PreferKey =
    preferRaw === "sales_partner_commercial" || preferRaw === "growth_partners"
      ? preferRaw
      : "auto";
  // Always use membership=false for shared layout/page gate cache.
  // Seat counts load only when an overview/sellers page asks explicitly via true.
  return resolveCommercialPanelAccessCached(
    preferKey,
    options.includeMembershipSummary === true,
  );
}
