import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

/**
 * Feature owner: CUSTOMER APP
 * Aipify seller contact host. Reuses the existing partner support form.
 * Company sellers stay on the merchant panel.
 */
export default async function SalesPartnerHelpContactPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/contact");
  const PartnersContact = (await import("@/app/partners/account/help/contact/page")).default;
  return <PartnersContact />;
}
