/**
 * Shared loader for commercial Sales Partner APP pages.
 * Branches CSP re-exports vs tenant_commercial surfaces.
 * Transient entitlement failures are not treated as unlicensed.
 */

import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import type { CommercialEntitlementState } from "./commercial-entitlement-state";
import { readTenantCommercialMembershipSummary } from "./tenant-membership-summary";
import { getSalesPartnerCommercialLabels } from "./labels";
import { getLocale } from "@/lib/i18n/get-locale";

export type CommercialPageContext =
  | { mode: "unauthorized" }
  | { mode: "temporarily_unavailable"; entitlementState: CommercialEntitlementState }
  | { mode: "activation_pending"; entitlementState: CommercialEntitlementState }
  | { mode: "csp" }
  | {
      mode: "tenant_commercial";
      licenseActive: true;
      licenseLevelKey: string | null;
      maxActiveSellers: number | null;
      activeSellerCount: number | null;
      pendingInvitationCount: number | null;
      organizationId: string | null;
      programId: string | null;
      labels: Awaited<ReturnType<typeof getSalesPartnerCommercialLabels>>;
      entitlementState: CommercialEntitlementState;
    };

/**
 * APP /app/sales-partner/* loader.
 * Shares the layout entitlement gate cache (membership counts loaded separately).
 */
export async function loadCommercialSalesPartnerPage(): Promise<CommercialPageContext> {
  const access = await resolveCommercialPanelAccess({
    prefer: "sales_partner_commercial",
    includeMembershipSummary: false,
  });
  if (access.kind === "unauthorized") return { mode: "unauthorized" };
  if (access.kind === "unavailable") {
    return {
      mode: "temporarily_unavailable",
      entitlementState: access.entitlementState,
    };
  }
  if (access.kind === "denied") {
    if (
      access.entitlementState === "ACTIVATION_PENDING" ||
      access.entitlementState === "EXPIRED"
    ) {
      return { mode: "activation_pending", entitlementState: access.entitlementState };
    }
    return { mode: "unauthorized" };
  }

  if (access.source === "csp" || access.source === "growth") {
    return { mode: "csp" };
  }

  const [locale, membership] = await Promise.all([
    getLocale(),
    access.organizationId && access.programId
      ? readTenantCommercialMembershipSummary({
          organizationId: access.organizationId,
          programId: access.programId,
          maxActiveSellers: access.maxActiveSellers,
        })
      : Promise.resolve(null),
  ]);
  const labels = await getSalesPartnerCommercialLabels(locale);
  return {
    mode: "tenant_commercial",
    licenseActive: true,
    licenseLevelKey: access.licenseLevelKey,
    maxActiveSellers: access.maxActiveSellers,
    activeSellerCount: membership?.activeSellerCount ?? access.activeSellerCount,
    pendingInvitationCount:
      membership?.pendingInvitationCount ?? access.pendingInvitationCount,
    organizationId: access.organizationId,
    programId: access.programId,
    labels,
    entitlementState: access.entitlementState,
  };
}
