import { CertifiedSalesPartnerHelpPanel } from "@/components/partners-portal/CertifiedSalesPartnerHelpPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspHelpLabels } from "@/lib/partners-portal/csp-section-labels";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerHelpPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help");
  return renderAppSellerSection({
    titleKey: "helpTitle",
    subtitleKey: "helpIntro",
    children: ({ t }) => (
      <CertifiedSalesPartnerHelpPanel labels={buildCspHelpLabels(t)} hideHeader />
    ),
  });
}
