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
      labels.searchLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsSearchLabel");
      labels.searchPlaceholder = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsSearchPlaceholder");
      labels.privacyNote = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsPrivacyNote");
      labels.noMatchBody = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsNoMatchBody");
      labels.clearFilters = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsClearFilters");
      labels.productFilterLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilter");
      labels.productFilterAll = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilterAll");
      labels.dateFromLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateFrom");
      labels.dateToLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateTo");
      labels.noMatchTitle = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsNoMatchTitle");
      labels.loadError = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsLoadError");
      labels.expiresCol = tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsExpiresCol");
      labels.channels = {
        ...labels.channels,
        partner_code: tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsSellerCode"),
      };
      labels.stage = {
        ...labels.stage,
        window_open: tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsStageOpen"),
        window_expired: tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsStageExpired"),
      };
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
