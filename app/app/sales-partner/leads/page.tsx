import { CertifiedSalesPartnerLeadsPanel } from "@/components/partners-portal/CertifiedSalesPartnerLeadsPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspLeadsLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildAppSellerEmptyModel } from "@/lib/app/app-seller-empty-model";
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
          emptyModel={buildAppSellerEmptyModel(tApp, "leads")}
          hideHeader
        />
      );
    },
  });
}
