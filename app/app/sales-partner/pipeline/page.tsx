import { CertifiedSalesPartnerSalesPanel } from "@/components/partners-portal/CertifiedSalesPartnerPortalPanels";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspSalesLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildAppSellerEmptyModel } from "@/lib/app/app-seller-empty-model";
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
      labels.searchLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesSearchLabel");
      labels.searchPlaceholder = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesSearchPlaceholder");
      labels.filterStatusLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesFilterStatus");
      labels.filterAllStatuses = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesFilterAll");
      labels.productFilterLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilter");
      labels.productFilterAll = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilterAll");
      labels.dateFromLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateFrom");
      labels.dateToLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateTo");
      labels.currencyFilterLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listCurrencyFilter");
      labels.currencyFilterAll = tApp("customerApp.salesPartnerCommercial.approvedSeller.listCurrencyFilterAll");
      labels.resultCount = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesResultCount");
      labels.noMatchTitle = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesNoMatchTitle");
      labels.noMatchBody = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesNoMatchBody");
      labels.clearFilters = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesClearFilters");
      labels.periodsCol = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesPeriodsCol");
      labels.loadError = tApp("customerApp.salesPartnerCommercial.approvedSeller.salesLoadError");
      return (
        <CertifiedSalesPartnerSalesPanel
          labels={labels}
          locale={locale}
          emptyModel={buildAppSellerEmptyModel(tApp, "sales")}
          hideHeader
        />
      );
    },
  });
}
