import { redirect } from "next/navigation";
import { SalesPartnerCommercialSurfacePanel } from "@/components/app/sales-partner-commercial";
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
    <SalesPartnerCommercialSurfacePanel
      labels={ctx.labels}
      surfaceId="commissions"
      licenseActive={ctx.licenseActive}
      emptyActionHref="/app/sales-partner/products"
    />
  );
}
