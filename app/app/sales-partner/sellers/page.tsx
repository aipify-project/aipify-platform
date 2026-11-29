import { redirect } from "next/navigation";
import { SalesPartnerSellersAdminPanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

/**
 * Owner/admin seller administration for paid tenant_commercial programs.
 * Free CSP partners stay on the partners plane (redirect to prospects host).
 */
export default async function SalesPartnerSellersAdminPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/sellers");
  }
  if (ctx.mode === "csp") {
    const PartnersProspects = (await import("@/app/partners/customers/prospects/page")).default;
    return <PartnersProspects />;
  }

  return (
    <SalesPartnerSellersAdminPanel
      labels={ctx.labels}
      licenseActive={ctx.licenseActive}
      licenseLevelKey={ctx.licenseLevelKey}
      maxActiveSellers={ctx.maxActiveSellers}
      activeSellerCount={ctx.activeSellerCount}
      pendingInvitationCount={ctx.pendingInvitationCount}
      programId={ctx.programId}
    />
  );
}
