import { redirect } from "next/navigation";
import { SalesPartnerCommercialCommissionPanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerCommissionsPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/commissions");
  }
  if (ctx.mode === "csp") {
    const PartnersSettlement = (await import("@/app/partners/settlement/page")).default;
    return <PartnersSettlement />;
  }

  return (
    <SalesPartnerCommercialCommissionPanel
      labels={ctx.labels}
      licenseActive={ctx.licenseActive}
    />
  );
}
