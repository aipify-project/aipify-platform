/**
 * Shared loader for commercial Sales Partner APP pages.
 * Branches CSP re-exports vs tenant_commercial surfaces.
 * Transient entitlement failures are not treated as unlicensed.
 *
 * Seat/membership counts are secondary — primary authorized chrome must render
 * without waiting on service-role membership queries.
 */

import { cookies, headers } from "next/headers";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import type { CommercialEntitlementState } from "./commercial-entitlement-state";
import { getSalesPartnerCommercialLabels } from "./labels";
import { getLocale } from "@/lib/i18n/get-locale";
import {
  resolveSalesPartnerAccessPrefer,
  SALES_PARTNER_SURFACE_COOKIE,
} from "./sales-partner-surface";

export type CommercialPageContext =
  | { mode: "unauthorized" }
  | { mode: "temporarily_unavailable"; entitlementState: CommercialEntitlementState }
  | { mode: "activation_pending"; entitlementState: CommercialEntitlementState }
  | { mode: "csp" }
  | { mode: "tenant_seller" }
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
      locale: string;
      entitlementState: CommercialEntitlementState;
    };

/**
 * APP /app/sales-partner/* loader.
 * Shares the layout entitlement gate cache. Does not block on membership seats.
 */
export async function loadCommercialSalesPartnerPage(): Promise<CommercialPageContext> {
  const headerStore = await headers();
  const cookieStore = await cookies();
  const access = await resolveCommercialPanelAccess({
    prefer: resolveSalesPartnerAccessPrefer({
      pathname: headerStore.get("x-pathname"),
      search: headerStore.get("x-search"),
      cookie: cookieStore.get(SALES_PARTNER_SURFACE_COOKIE)?.value ?? null,
    }),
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
  if (access.source === "tenant_seller") {
    return { mode: "tenant_seller" };
  }

  const locale = await getLocale();
  const labels = await getSalesPartnerCommercialLabels(locale);
  return {
    mode: "tenant_commercial",
    licenseActive: true,
    licenseLevelKey: access.licenseLevelKey,
    maxActiveSellers: access.maxActiveSellers,
    // Seat count from get_sales_partner_program_license_snapshot (via panel access).
    activeSellerCount: access.activeSellerCount,
    pendingInvitationCount: null,
    organizationId: access.organizationId,
    programId: access.programId,
    labels,
    locale,
    entitlementState: access.entitlementState,
  };
}
