import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/**
 * Merchant owners manage published products and sales destinations.
 * Company sellers stay on the company products panel.
 * Aipify seller personal sales pages stay on the seller surface.
 */
export default async function AppSalesPartnerSalesPageAlias() {
  const access = await resolveCommercialPanelAccess();
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sales?tab=products");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }
  const PartnersSalesPage = (await import("@/app/partners/sales-page/page")).default;
  return <PartnersSalesPage />;
}
