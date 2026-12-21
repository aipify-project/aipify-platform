import { CertifiedSalesPartnerHelpPanel } from "@/components/partners-portal/CertifiedSalesPartnerHelpPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspHelpLabels } from "@/lib/partners-portal/csp-section-labels";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerHelpPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help");
  return renderAppSellerSection({
    titleKey: "helpTitle",
    subtitleKey: "helpIntro",
    children: ({ t, tApp }) => {
      const labels = buildCspHelpLabels(t);
      labels.sections = labels.sections.map((section) => {
        if (section.id === "salesLinks") {
          return {
            ...section,
            body: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpSalesLinksBody"),
          };
        }
        if (section.id === "commission") {
          return {
            ...section,
            body: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpCommissionIntro"),
          };
        }
        return section;
      });
      labels.sharedApp = labels.sharedApp.map((section) => {
        if (section.id === "profile") {
          return {
            ...section,
            body: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpSharedProfileBody"),
          };
        }
        if (section.id === "support") {
          return {
            ...section,
            body: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpSharedSupportBody"),
          };
        }
        return section;
      });
      return <CertifiedSalesPartnerHelpPanel labels={labels} hideHeader />;
    },
  });
}
