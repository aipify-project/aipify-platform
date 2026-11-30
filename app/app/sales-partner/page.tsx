import { redirect } from "next/navigation";
import { SalesPartnerCommercialDashboard } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerOverviewPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (ctx.mode === "csp") {
    const PartnersHome = (await import("@/app/partners/page")).default;
    return <PartnersHome />;
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  return (
    <SalesPartnerCommercialDashboard
      labels={ctx.labels}
      licenseActive={ctx.licenseActive}
      licenseLevelKey={ctx.licenseLevelKey}
      maxActiveSellers={ctx.maxActiveSellers}
      activeSellerCount={ctx.activeSellerCount}
      pendingInvitationCount={ctx.pendingInvitationCount}
      organizationId={ctx.organizationId}
    />
  );
}
