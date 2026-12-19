import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerHelpGettingStartedPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/getting-started");
  const PartnersGettingStarted = (
    await import("@/app/partners/account/help/getting-started/page")
  ).default;
  return <PartnersGettingStarted />;
}
