import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerHelpPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help");
  const PartnersHelp = (await import("@/app/partners/account/settings/page")).default;
  return <PartnersHelp />;
}
