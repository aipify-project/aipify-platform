/**
 * Shared loader for commercial Sales Partner APP pages.
 * Branches CSP re-exports vs tenant_commercial surfaces.
 */

import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { getSalesPartnerCommercialLabels } from "./labels";
import { getLocale } from "@/lib/i18n/get-locale";

export type CommercialPageContext =
  | { mode: "unauthorized" }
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
    };

/**
 * APP /app/sales-partner/* loader.
 * Prefers tenant commercial when the org has an operational license — even if the
 * same user also holds Growth Partners (CSP). CSP re-export only when commercial
 * is not available. Dual membership is preserved via program context.
 */
export async function loadCommercialSalesPartnerPage(): Promise<CommercialPageContext> {
  const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
  if (access.kind === "unauthorized") return { mode: "unauthorized" };
  if (access.kind === "denied") return { mode: "unauthorized" };

  if (access.source === "csp" || access.source === "growth") {
    return { mode: "csp" };
  }

  const locale = await getLocale();
  const labels = await getSalesPartnerCommercialLabels(locale);
  return {
    mode: "tenant_commercial",
    licenseActive: true,
    licenseLevelKey: access.licenseLevelKey,
    maxActiveSellers: access.maxActiveSellers,
    activeSellerCount: access.activeSellerCount,
    pendingInvitationCount: access.pendingInvitationCount,
    organizationId: access.organizationId,
    programId: access.programId,
    labels,
  };
}
