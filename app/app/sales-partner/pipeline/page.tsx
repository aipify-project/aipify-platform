import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerPipelinePage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/pipeline");
  const PartnersPipeline = (await import("@/app/partners/customers/pipeline/page")).default;
  return <PartnersPipeline />;
}
