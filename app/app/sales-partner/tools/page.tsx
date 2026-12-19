import { renderSalesPartnerMarketingHost } from "@/lib/sales-partner-app-migration/render-marketing-host";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerToolsPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/tools");
  return renderSalesPartnerMarketingHost("center");
}
