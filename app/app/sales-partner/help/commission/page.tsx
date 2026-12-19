import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerHelpCommissionPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/commission");
  const PartnersHelpCommission = (
    await import("@/app/partners/account/help/commission/page")
  ).default;
  return <PartnersHelpCommission />;
}
