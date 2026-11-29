import { redirect } from "next/navigation";
import { SalesPartnerCommercialSurfacePanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { SALES_PARTNER_PRODUCT_ADMIN_ROUTE } from "@/lib/sales-partner-commercial-product/product-admin";

export default async function SalesPartnerLinksPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/links");
  }
  if (ctx.mode === "csp") {
    const PartnersLinks = (await import("@/app/partners/referrals/links/page")).default;
    return <PartnersLinks />;
  }

  return (
    <SalesPartnerCommercialSurfacePanel
      labels={ctx.labels}
      surfaceId="links"
      licenseActive={ctx.licenseActive}
      emptyActionHref={SALES_PARTNER_PRODUCT_ADMIN_ROUTE}
    />
  );
}
