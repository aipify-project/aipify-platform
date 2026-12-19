import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerSalesPageHost() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/sales-page");
  const PartnersSalesPage = (await import("@/app/partners/sales-page/page")).default;
  return <PartnersSalesPage />;
}
