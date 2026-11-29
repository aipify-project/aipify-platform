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
      organizationId: string | null;
      labels: Awaited<ReturnType<typeof getSalesPartnerCommercialLabels>>;
    }
  | {
      mode: "tenant_commercial_pending";
      licenseActive: false;
      licenseLevelKey: null;
      maxActiveSellers: null;
      organizationId: string | null;
      labels: Awaited<ReturnType<typeof getSalesPartnerCommercialLabels>>;
    };

export async function loadCommercialSalesPartnerPage(): Promise<CommercialPageContext> {
  const access = await resolveCommercialPanelAccess();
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
    organizationId: access.organizationId,
    labels,
  };
}
