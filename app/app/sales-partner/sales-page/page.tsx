import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { shouldUseTenantCommercialOwnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/**
 * Merchant owners manage published products and sales destinations.
 * Seller personal sales pages stay on the seller surface.
 */
export default async function AppSalesPartnerSalesPageAlias() {
  const access = await resolveCommercialPanelAccess();
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sales?tab=products");
  }
  const PartnersSalesPage = (await import("@/app/partners/sales-page/page")).default;
  return <PartnersSalesPage />;
}
