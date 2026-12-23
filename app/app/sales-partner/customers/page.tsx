import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CertifiedSalesPartnerCustomersPanel } from "@/components/partners-portal/CertifiedSalesPartnerCustomersPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspCustomersLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildAppSellerEmptyModel } from "@/lib/app/app-seller-empty-model";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";
import { readSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { buildSellerCompanyScopeLabels } from "@/lib/sales-partner-commercial-product/seller-company-scope-labels";
import { createClient } from "@/lib/supabase/server";

export default async function SalesPartnerCustomersPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/customers");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sellers?tab=applications");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const supabase = await createClient();
  const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
  if (!companiesRead.ok) {
    return renderSellerPageUnavailable();
  }
  const companies = companiesRead.companies;

  return renderAppSellerSection({
    titleKey: "customersTitle",
    subtitleKey: "customersIntro",
    children: ({ locale, t, tApp }) => {
      const labels = buildCspCustomersLabels(t);
      labels.title = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersTitle");
      labels.intro = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersIntro");
      labels.qualificationNote = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersQualificationNote",
      );
      labels.attributionTitle = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionTitle",
      );
      labels.attributionIntro = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionIntro",
      );
      labels.attributionWindowCol = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionWindowCol",
      );
      labels.attributionStatusCol = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionStatusCol",
      );
      labels.attributionOpen = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionOpen",
      );
      labels.attributionExpired = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionExpired",
      );
      labels.attributionUnknown = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionUnknown",
      );
      labels.attributionDurationNote = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionDurationNote",
      );
      labels.attributionNoSaleYet = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionNoSaleYet",
      );
      labels.attributionEmpty = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersAttributionEmpty",
      );
      labels.registeredCol = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.customersRegisteredCol",
      );
      labels.confirmedCol = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersConfirmedCol");
      labels.periodsCol = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersPeriodsCol");
      labels.privacyNote = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersPrivacyNote");
      labels.searchLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersSearchLabel");
      labels.noMatchTitle = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersNoMatchTitle");
      labels.noMatchBody = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersNoMatchBody");
      labels.loadError = tApp("customerApp.salesPartnerCommercial.approvedSeller.customersLoadError");
      labels.productFilterLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilter");
      labels.productFilterAll = tApp("customerApp.salesPartnerCommercial.approvedSeller.listProductFilterAll");
      labels.dateFromLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateFrom");
      labels.dateToLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listDateTo");
      labels.currencyFilterLabel = tApp("customerApp.salesPartnerCommercial.approvedSeller.listCurrencyFilter");
      labels.currencyFilterAll = tApp("customerApp.salesPartnerCommercial.approvedSeller.listCurrencyFilterAll");
      return (
        <Suspense
          fallback={
            <div className="flex min-h-[200px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          }
        >
          <CertifiedSalesPartnerCustomersPanel
            labels={labels}
            locale={locale}
            emptyModel={buildAppSellerEmptyModel(tApp, "customers")}
            hideHeader
            companies={companies}
            companyScopeLabels={buildSellerCompanyScopeLabels(tApp)}
            merchantScopeUnavailable={tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.campaignsMerchantStatsUnavailable",
            )}
          />
        </Suspense>
      );
    },
  });
}
