import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerLeadsPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/leads");
  const PartnersLeads = (await import("@/app/partners/customers/leads/page")).default;
  return <PartnersLeads />;
}
