import { redirect } from "next/navigation";
import { SalesPartnerCommercialSurfacePanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

/**
 * Mine kunder — commercial leads/customers (distinct from Sellers administration).
 */
export default async function SalesPartnerCustomersPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/customers");
  }
  if (ctx.mode === "csp") {
    const PartnersProspects = (await import("@/app/partners/customers/prospects/page")).default;
    return <PartnersProspects />;
  }

  return (
    <SalesPartnerCommercialSurfacePanel
      labels={ctx.labels}
      surfaceId="customers"
      licenseActive={ctx.licenseActive}
      emptyActionHref={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`}
    />
  );
}
