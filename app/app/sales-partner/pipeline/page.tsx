import { CertifiedSalesPartnerSalesPanel } from "@/components/partners-portal/CertifiedSalesPartnerPortalPanels";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspSalesLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildEmptyModel, buildSectionHero } from "@/lib/partners-portal/sales-experience-content";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

export default async function SalesPartnerPipelinePage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/pipeline");
  return renderAppSellerSection({
    titleKey: "salesListTitle",
    subtitleKey: "salesListIntro",
    children: ({ locale, t, tApp }) => {
      const labels = buildCspSalesLabels(t);
      labels.title = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesListTitle");
      labels.intro = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesListIntro");
      return (
        <CertifiedSalesPartnerSalesPanel
          labels={labels}
          locale={locale}
          guide={buildSectionHero(t, "sales")}
          emptyModel={buildEmptyModel(t, "sales", "/app/sales-partner/products")}
          hideHeader
        />
      );
    },
  });
}
