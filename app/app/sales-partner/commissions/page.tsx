import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getLocale } from "@/lib/i18n/get-locale";
import { SalesPartnerSellerCommissionLedgerPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSellerCommissionLedgerPanel";

/**
 * Commission / earnings / monthly history / payouts overview.
 * Tenant commercial → sales hub. Company sellers see their own merchant ledger.
 * CSP → thin-host settlement (bank edit stays on profile).
 */
export default async function SalesPartnerCommissionsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/commissions");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sales?tab=commissions");
  }
  if (isMerchantSellerAccess(access)) {
    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);
    return (
      <SalesPartnerSellerCommissionLedgerPanel
        locale={locale}
        labels={{
          title: labels.salesHubCtaViewCommissions,
          emptyTitle: labels.salesHubEmptyCommissionsTitle,
          emptyBody: labels.salesHubEmptyCommissionsBody,
          unavailable: labels.salesHubDataUnavailable,
          retry: labels.retry,
          unverified: labels.salesHubDataUnavailable,
          settlementsTitle: labels.salesHubCtaSettlements,
        }}
      />
    );
  }

  const PartnersSettlement = (await import("@/app/partners/settlement/page")).default;
  return <PartnersSettlement />;
}
