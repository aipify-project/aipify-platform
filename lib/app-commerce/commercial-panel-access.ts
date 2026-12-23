/**
 * Sales Partner panel gate: CSP/growth AND/OR operational tenant_commercial.
 * Dual membership is allowed — shared /app/sales-partner defaults to seller identity,
 * with an explicit commercial surface for paid merchant administration.
 * Transient Core failures → TEMPORARILY_UNAVAILABLE (never false UNLICENSED).
 * Fail-closed authorization — never grants from client claims.
 *
 * Critical path for licensed commercial owners:
 *   session + request-scoped org context + license snapshot
 * Growth/CSP portal RPCs are secondary and must not block that path.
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
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import {
  readSellerAuthorizedCompaniesForPanel,
  resolveMerchantSellerCompanyId,
} from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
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
      source: "csp" | "growth" | "tenant_commercial" | "tenant_seller";
      /** All authorized program types for this session. */
      authorizedSources: Array<"csp" | "growth" | "tenant_commercial" | "tenant_seller">;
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

type CommercialLane = {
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
};

/** Bound commercial license SoR so a hanging SoR cannot block CSP sellers. */
const COMMERCIAL_LANE_TIMEOUT_MS = 10_000;
/** Soft wait for dual-identity commercial metadata after CSP is already allowed. */
const COMMERCIAL_SOFT_WAIT_MS = 1_200;
const COMMERCIAL_LANE_RETRY_REASONS = new Set([
  "commercial_lane_timeout",
  "panel_access_error",
  "rpc_error",
  "service_role_unavailable",
  "timeout",
]);

function withBudget<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

function emptyCommercialLane(reason: string, entitlementState: CommercialEntitlementState = "UNLICENSED"): CommercialLane {
  return {
    organizationId: null,
    entitlementState,
    mayOperate: false,
    ready: false,
    reason,
    maxActiveSellers: null,
    licenseLevelKey: null,
    programId: null,
    licenseStatus: null,
    activeSellerCount: null,
    pendingInvitationCount: null,
  };
}

async function resolveCommercialLane(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<CommercialLane> {
  const run = async (): Promise<CommercialLane> => {
    try {
      const tenant = await resolveCommerceOrganizationId(supabase);
      if (!tenant?.organizationId) {
        const { context, errorMessage } = await getRequestAppOrganizationContext();
        if (context.state === "database_execution_error" || errorMessage) {
          return emptyCommercialLane("rpc_error", "TEMPORARILY_UNAVAILABLE");
        }
        return emptyCommercialLane("tenant_required");
      }

      const commercial = await readTenantCommercialLicenseForOwner(tenant.organizationId);
      if (!commercial.ready) {
        const entitlementState = classifyCommercialEntitlementState({
          ready: false,
          mayOperate: false,
          reason: commercial.reason,
        });
        return {
          ...emptyCommercialLane(commercial.reason ?? "commercial_not_ready", entitlementState),
          organizationId: tenant.organizationId,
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
        // Authoritative seat consumers from get_sales_partner_program_license_snapshot (Y10A).
        activeSellerCount: commercial.snapshot.activeSellerCount,
        pendingInvitationCount: null,
      };
    } catch {
      return emptyCommercialLane("panel_access_error", "TEMPORARILY_UNAVAILABLE");
    }
  };

  const readOnce = async (): Promise<CommercialLane> => {
    try {
      return await withBudget(
        run(),
        COMMERCIAL_LANE_TIMEOUT_MS,
        emptyCommercialLane("commercial_lane_timeout", "TEMPORARILY_UNAVAILABLE"),
      );
    } catch {
      return emptyCommercialLane("panel_access_error", "TEMPORARILY_UNAVAILABLE");
    }
  };

  const first = await readOnce();
  if (first.reason && COMMERCIAL_LANE_RETRY_REASONS.has(first.reason)) {
    return readOnce();
  }
  return first;
}

type PreferKey = "auto" | "sales_partner_commercial" | "growth_partners";

function buildCommercialAllowed(
  userId: string,
  commercialLane: CommercialLane,
  opts?: {
    cspSource?: "csp" | "growth" | null;
    activeSellerCount?: number | null;
    pendingInvitationCount?: number | null;
  },
): Extract<CommercialPanelAccess, { kind: "allowed" }> {
  const cspSource = opts?.cspSource ?? null;
  const authorizedSources: Array<"csp" | "growth" | "tenant_commercial" | "tenant_seller"> = [
    "tenant_commercial",
  ];
  if (cspSource) authorizedSources.unshift(cspSource);

  const programs = [
    buildGrowthPartnersProgram({ authorized: Boolean(cspSource) }),
    commercialLane.organizationId
      ? buildSalesPartnerCommercialProgram({
          organizationId: commercialLane.organizationId,
          mayOperate: commercialLane.mayOperate,
          ready: commercialLane.ready,
          programId: commercialLane.programId,
        })
      : null,
  ].filter((p): p is NonNullable<typeof p> => Boolean(p));

  return {
    kind: "allowed",
    source: "tenant_commercial",
    authorizedSources,
    userId,
    organizationId: commercialLane.organizationId,
    maxActiveSellers: commercialLane.maxActiveSellers,
    activeSellerCount: opts?.activeSellerCount ?? commercialLane.activeSellerCount,
    pendingInvitationCount:
      opts?.pendingInvitationCount ?? commercialLane.pendingInvitationCount,
    licenseLevelKey: commercialLane.licenseLevelKey,
    programId: commercialLane.programId,
    programContext: buildAppProgramContextSnapshot({
      organizationId: commercialLane.organizationId,
      programs,
    }),
    entitlementState: commercialLane.entitlementState,
  };
}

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

      // Commercial lane first — start commercial SoR immediately.
      // Both lanes then race; for prefer=auto, CSP/growth may decide without
      // waiting for a hanging commercial SoR (owner QA: timeout → false unavailable).
      const commercialLanePromise = resolveCommercialLane(supabase);
      const portalPromise = resolvePartnersPortalServerAccess().catch(
        (): Awaited<ReturnType<typeof resolvePartnersPortalServerAccess>> => ({
          kind: "unavailable",
          reason: "partners_portal_gate_error",
        }),
      );

      function cspMeta(portal: Awaited<ReturnType<typeof resolvePartnersPortalServerAccess>>): {
        cspAllowed: boolean;
        cspUnauthorized: boolean;
        cspUnavailable: boolean;
        cspSource: "csp" | "growth" | null;
      } {
        const cspAllowed = portal.kind === "allowed";
        return {
          cspAllowed,
          cspUnauthorized: portal.kind === "unauthorized",
          cspUnavailable: portal.kind === "unavailable",
          cspSource: cspAllowed
            ? portal.source === "growth"
              ? "growth"
              : "csp"
            : null,
        };
      }

      function buildSellerAllowed(
        userId: string,
        cspSource: "csp" | "growth",
        commercialLane: CommercialLane,
      ): Extract<CommercialPanelAccess, { kind: "allowed" }> {
        const authorizedSources: Array<"csp" | "growth" | "tenant_commercial" | "tenant_seller"> = [
          cspSource,
        ];
        if (commercialLane.mayOperate) authorizedSources.push("tenant_commercial");
        return {
          kind: "allowed",
          source: cspSource,
          authorizedSources,
          userId,
          organizationId: commercialLane.mayOperate ? commercialLane.organizationId : null,
          maxActiveSellers: commercialLane.mayOperate ? commercialLane.maxActiveSellers : null,
          activeSellerCount: commercialLane.mayOperate ? commercialLane.activeSellerCount : null,
          pendingInvitationCount: commercialLane.mayOperate
            ? commercialLane.pendingInvitationCount
            : null,
          licenseLevelKey: commercialLane.mayOperate ? commercialLane.licenseLevelKey : null,
          programId: commercialLane.mayOperate ? commercialLane.programId : null,
          programContext: buildAppProgramContextSnapshot({
            organizationId: commercialLane.organizationId,
            programs: [
              buildGrowthPartnersProgram({ authorized: true }),
              commercialLane.organizationId
                ? buildSalesPartnerCommercialProgram({
                    organizationId: commercialLane.organizationId,
                    mayOperate: commercialLane.mayOperate,
                    ready: commercialLane.ready,
                    programId: commercialLane.programId,
                  })
                : null,
            ].filter((p): p is NonNullable<typeof p> => Boolean(p)),
          }),
          entitlementState: "ACTIVE",
        };
      }

      function buildMerchantSellerAllowed(
        userId: string,
        companyId: string | null,
      ): Extract<CommercialPanelAccess, { kind: "allowed" }> {
        return {
          kind: "allowed",
          source: "tenant_seller",
          authorizedSources: ["tenant_seller"],
          userId,
          organizationId: companyId,
          maxActiveSellers: null,
          activeSellerCount: null,
          pendingInvitationCount: null,
          licenseLevelKey: null,
          programId: null,
          programContext: buildAppProgramContextSnapshot({
            organizationId: companyId,
            programs: [],
          }),
          entitlementState: "ACTIVE",
        };
      }

      // prefer=auto: durable seller identity wins — do not wait for commercial SoR hang.
      if (preferKey === "auto") {
        const portal = await portalPromise;
        const { cspAllowed, cspSource } = cspMeta(portal);
        if (cspAllowed && cspSource) {
          const commercialLane = await withBudget(
            commercialLanePromise,
            COMMERCIAL_SOFT_WAIT_MS,
            emptyCommercialLane("commercial_soft_wait_skipped"),
          );
          return buildSellerAllowed(user.id, cspSource, commercialLane);
        }
      }

      const commercialLane = await commercialLanePromise;

      async function resolveCspSource() {
        return cspMeta(await portalPromise);
      }

      if (
        (preferKey === "sales_partner_commercial" || preferKey === "auto") &&
        commercialLane.mayOperate
      ) {
        const { cspSource, cspAllowed } = await resolveCspSource();
        // auto: durable Aipify seller identity wins over merchant-owner shell when both exist.
        if (preferKey === "auto" && cspAllowed && cspSource) {
          return buildSellerAllowed(user.id, cspSource, commercialLane);
        }

        let activeSellerCount = commercialLane.activeSellerCount;
        let pendingInvitationCount = commercialLane.pendingInvitationCount;
        if (
          includeMembershipSummary &&
          commercialLane.organizationId &&
          commercialLane.programId
        ) {
          const membership = await readTenantCommercialMembershipSummary({
            organizationId: commercialLane.organizationId,
            programId: commercialLane.programId,
            snapshotActiveMembershipCount: commercialLane.activeSellerCount,
            maxActiveSellers: commercialLane.maxActiveSellers,
          });
          const { preferMembershipSellerCountOverSnapshot } = await import(
            "@/lib/sales-partner-commercial-product/active-seller-capacity"
          );
          // Snapshot (Y10A) wins; membership only fills pending invites / fallback.
          activeSellerCount = preferMembershipSellerCountOverSnapshot({
            membershipSellerCount: membership?.activeSellerCount ?? 0,
            snapshotActiveMembershipCount: commercialLane.activeSellerCount,
          });
          pendingInvitationCount = membership?.pendingInvitationCount ?? 0;
        }
        return buildCommercialAllowed(user.id, commercialLane, {
          cspSource,
          activeSellerCount,
          pendingInvitationCount,
        });
      }

      // Secondary path: Growth/CSP (or commercial failed) — still fail-closed.
      const { cspAllowed, cspUnauthorized, cspUnavailable, cspSource } =
        await resolveCspSource();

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

      const authorizedSources: Array<"csp" | "growth" | "tenant_commercial" | "tenant_seller"> = [];
      if (cspSource) authorizedSources.push(cspSource);
      if (commercialLane.mayOperate) authorizedSources.push("tenant_commercial");

      if (authorizedSources.length === 0) {
        const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
        if (!companiesRead.ok) {
          return {
            kind: "unavailable",
            reason: "seller_authorized_companies_temporarily_unavailable",
            entitlementState: "TEMPORARILY_UNAVAILABLE",
          };
        }
        const companies = companiesRead.companies;
        const { context } = await getRequestAppOrganizationContext();
        const selectedCompanyId =
          context.company_id ?? context.organization_id ?? commercialLane.organizationId;
        const merchantCompanyId = resolveMerchantSellerCompanyId(companies, selectedCompanyId);
        if (merchantCompanyId) {
          return buildMerchantSellerAllowed(user.id, merchantCompanyId);
        }

        if (cspUnauthorized && !commercialLane.organizationId) return { kind: "unauthorized" };

        // Definitive commercial unlicensed (resolved Core read) must not be masked by a
        // CSP portal transport failure — wrong-company / unlicensed fixtures must show
        // license-required, not "temporarily unavailable".
        if (commercialLane.entitlementState === "UNLICENSED") {
          return {
            kind: "denied",
            reason:
              commercialLane.reason === "commercial_license_missing" ||
              commercialLane.reason === "tenant_required" ||
              commercialLane.reason === "not_licensed"
                ? "csp_partner_or_commercial_license_required"
                : (commercialLane.reason ?? "csp_partner_or_commercial_license_required"),
            entitlementState: "UNLICENSED",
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

        // CSP gate transport failure must not present as "license / application missing"
        // when commercial SoR did not resolve a definitive unlicensed state.
        if (cspUnavailable) {
          return {
            kind: "unavailable",
            reason: "partners_portal_temporarily_unavailable",
            entitlementState: "TEMPORARILY_UNAVAILABLE",
          };
        }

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

        return {
          kind: "denied",
          reason: "csp_partner_or_commercial_license_required",
          entitlementState: "UNLICENSED",
        };
      }

      let source: "csp" | "growth" | "tenant_commercial" | "tenant_seller";
      if (commercialLane.mayOperate) {
        source = "tenant_commercial";
      } else if (preferKey === "growth_partners" && cspSource) {
        source = cspSource;
      } else if (cspSource) {
        source = cspSource;
      } else {
        return {
          kind: "denied",
          reason: "csp_partner_or_commercial_license_required",
          entitlementState: commercialLane.entitlementState,
        };
      }

      if (source === "tenant_commercial") {
        return buildCommercialAllowed(user.id, commercialLane, {
          cspSource,
          activeSellerCount,
          pendingInvitationCount,
        });
      }

      return {
        kind: "allowed",
        source,
        authorizedSources,
        userId: user.id,
        organizationId: null,
        maxActiveSellers: null,
        activeSellerCount: null,
        pendingInvitationCount: null,
        licenseLevelKey: null,
        programId: null,
        programContext,
        entitlementState: "ACTIVE",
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
 * Prefer commercial for APP when licensed — do not wait on Growth/CSP.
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
  // Membership counts are never part of the shared layout/page gate cache key path
  // unless a caller explicitly opts in (secondary surfaces only).
  return resolveCommercialPanelAccessCached(
    preferKey,
    options.includeMembershipSummary === true,
  );
}
