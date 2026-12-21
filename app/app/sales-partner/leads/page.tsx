import { CertifiedSalesPartnerLeadsPanel } from "@/components/partners-portal/CertifiedSalesPartnerLeadsPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspLeadsLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildEmptyModel, buildSectionHero } from "@/lib/partners-portal/sales-experience-content";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerLeadsPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/leads");
  return renderAppSellerSection({
    titleKey: "leadsTitle",
    subtitleKey: "leadsIntro",
    children: ({ locale, t, tApp }) => {
      const labels = buildCspLeadsLabels(t);
      labels.title = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsTitle");
      labels.intro = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsIntro");
      return (
        <CertifiedSalesPartnerLeadsPanel
          labels={labels}
          locale={locale}
          guide={buildSectionHero(t, "leads")}
          emptyModel={buildEmptyModel(t, "leads", "/app/sales-partner/links")}
          hideHeader
        />
      );
    },
  });
}
