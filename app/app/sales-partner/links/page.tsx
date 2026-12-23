import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CertifiedSalesPartnerLinkPanel } from "@/components/partners-portal/CertifiedSalesPartnerLinkPanel";
import { SellerCampaignHero } from "@/components/app/sales-partner-commercial/SellerCampaignHero";
import type { CspCampaignLabels, CspCampaignMerchantLink } from "@/components/partners-portal/CertifiedSalesPartnerLinkPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { SalesPartnerSellerMerchantLinksPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSellerMerchantLinksPanel";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { readSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import type { SellerAuthorizedCompany } from "@/lib/sales-partner-commercial-product/seller-company-nav";
import { loadSellerMerchantCatalogForPanel } from "@/lib/sales-partner-commercial-product/seller-merchant-catalog-load";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { buildCspLinkLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildLinkGuide } from "@/lib/partners-portal/sales-experience-content";
import {
  hasApprovedPersonalSellerHost,
  renderSellerPageUnavailable,
} from "@/lib/app/approved-seller-native-host";

function campaignLabels(tApp: (key: string) => string): CspCampaignLabels {
  const k = (key: string) => tApp(`customerApp.salesPartnerCommercial.approvedSeller.${key}`);
  return {
    tabOverview: k("campaignsTabOverview"),
    tabMine: k("campaignsTabMine"),
    tabCreate: k("campaignsTabCreate"),
    intro: k("campaignsIntro"),
    resultsTitle: k("campaignsResultsTitle"),
    resultsBody: k("campaignsResultsBody"),
    clicks: k("campaignsClicks"),
    clicksHint: k("campaignsClicksHint"),
    registrations: k("campaignsRegistrations"),
    paidSales: k("campaignsPaidSales"),
    earnedCommission: k("campaignsEarnedCommission"),
    registrationConversion: k("campaignsRegistrationConversion"),
    paidConversion: k("campaignsPaidConversion"),
    notCalculable: k("campaignsNotCalculable"),
    notMeasured: k("campaignsNotMeasured"),
    statsUnavailable: k("campaignsStatsUnavailable"),
    statsError: k("campaignsStatsError"),
    retry: k("campaignsRetry"),
    campaignName: k("campaignsName"),
    campaignNameHint: k("campaignsNameHint"),
    campaignNameUnsupported: k("campaignsNameUnsupported"),
    campaignNameTooLong: k("campaignsNameTooLong"),
    unnamedCampaign: k("campaignsUnnamed"),
    chooseCompany: k("campaignsChooseCompany"),
    chooseProduct: k("campaignsChooseProduct"),
    companySearch: k("campaignsCompanySearch"),
    productSearch: k("campaignsProductSearch"),
    noMatch: k("campaignsNoMatch"),
    destinationTitle: k("campaignsDestinationTitle"),
    destinationBody: k("campaignsDestinationBody"),
    destinationUnknown: k("campaignsDestinationUnknown"),
    createdCol: k("campaignsCreatedCol"),
    campaignCol: k("campaignsCampaignCol"),
    channelCompareTitle: k("campaignsChannelCompare"),
    periodAll: k("campaignsPeriodAll"),
    period7: k("campaignsPeriod7"),
    period30: k("campaignsPeriod30"),
    period90: k("campaignsPeriod90"),
    periodCustom: k("campaignsPeriodCustom"),
    periodLabel: k("campaignsPeriodLabel"),
    filterAny: k("campaignsFilterAny"),
    statusLabel: k("campaignsStatusLabel"),
    filterSearch: k("campaignsFilterSearch"),
    dateFrom: k("campaignsDateFrom"),
    dateTo: k("campaignsDateTo"),
    filterCompanyAll: k("campaignsFilterAll"),
    filterCompanyAipify: k("campaignsFilterAipify"),
    filterCompanyOther: k("campaignsFilterOther"),
    emptyCreateCta: k("campaignsEmptyCta"),
    academyCta: k("campaignsAcademyCta"),
    deactivateMeaning: k("campaignsDeactivateMeaning"),
    nameNotStored: k("campaignsNameNotStored"),
    generalLink: k("campaignsGeneralLink"),
    oneCompany: k("campaignsOneCompany"),
    noCompany: k("campaignsNoCompany"),
    merchantStatsUnavailable: k("campaignsMerchantStatsUnavailable"),
  };
}

function merchantLinkRows(input: {
  companies: readonly SellerAuthorizedCompany[];
  catalog: Awaited<ReturnType<typeof loadSellerMerchantCatalogForPanel>>;
  generalLabel: string;
  unavailable: string;
  notCertified: string;
}): CspCampaignMerchantLink[] {
  const rows: CspCampaignMerchantLink[] = [];
  for (const company of input.companies) {
    const token = company.referralToken?.trim() || null;
    rows.push({
      id: `general:${company.companyId}`,
      companyId: company.companyId,
      companyName: company.displayName,
      title: input.generalLabel,
      productKey: null,
      path: token ? `/r/${encodeURIComponent(token)}` : null,
      unavailable: token ? null : input.unavailable,
      general: true,
    });
  }
  const seen = new Set<string>();
  for (const product of input.catalog.products) {
    const productKey = product.id.includes("::") ? product.id.split("::")[0] ?? product.id : product.id;
    const companyId = product.companyId?.trim() || "";
    const seenKey = `${companyId}::${productKey}`;
    if (!companyId || seen.has(seenKey)) continue;
    seen.add(seenKey);
    const company = input.companies.find((row) => row.companyId === companyId);
    const token = product.referralToken?.trim() || company?.referralToken?.trim() || null;
    const certified = input.catalog.promoteAllowedByProductKey[productKey] === true;
    const path =
      token && certified ? `/r/${encodeURIComponent(token)}/p/${encodeURIComponent(productKey)}` : null;
    rows.push({
      id: seenKey,
      companyId,
      companyName: company?.displayName ?? companyId,
      title: product.draft.productName,
      productKey,
      path,
      unavailable: path ? null : certified ? input.unavailable : input.notCertified,
      general: false,
    });
  }
  return rows;
}

export default async function SalesPartnerLinksPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/links");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=links");
  }
  if (isMerchantSellerAccess(access)) {
    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);
    const supabase = await createClient();
    const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
    if (!companiesRead.ok) {
      return renderSellerPageUnavailable();
    }
    const companies = companiesRead.companies;
    const catalog = await loadSellerMerchantCatalogForPanel({ supabase, companies });
    if (!catalog.ok) {
      return renderSellerPageUnavailable();
    }
    const rows = merchantLinkRows({
      companies,
      catalog,
      generalLabel: labels.sellerProductsGeneralLink,
      unavailable: labels.sellerProductsLinkUnavailable,
      notCertified: labels.sellerProductsApprovedNotCertified,
    }).map((row) => ({
      id: row.id,
      title: row.general ? row.companyName : row.title,
      path: row.path,
      unavailable: row.unavailable,
    }));

    const appDict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
    const tApp = createTranslator(appDict);
    return (
      <SalesPartnerSellerMerchantLinksPanel
        title={tApp("customerApp.salesPartnerCommercial.approvedSeller.linksTitle")}
        body={tApp("customerApp.salesPartnerCommercial.approvedSeller.linksIntro")}
        empty={labels.sellerProductsEmpty}
        copyLabel={labels.sellerProductsCopy}
        copiedLabel={labels.sellerProductsCopied}
        openLabel={labels.sellerProductsOpenLink}
        generalLabel={labels.sellerProductsGeneralLink}
        rows={rows}
      />
    );
  }

  const locale = await getLocale();
  const appDict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const tApp = createTranslator(appDict);
  const supabase = await createClient();
  const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
  if (!companiesRead.ok) {
    return renderSellerPageUnavailable();
  }
  const companies = companiesRead.companies;
  const catalog = await loadSellerMerchantCatalogForPanel({ supabase, companies });
  if (!catalog.ok) {
    return renderSellerPageUnavailable();
  }

  return renderAppSellerSection({
    titleKey: "linksTitle",
    subtitleKey: "linksIntro",
    kompisLabel: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisCta"),
    kompisQuery: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisHelp"),
    hero: (
      <SellerCampaignHero
        title={tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsHeroTitle")}
        body={tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsHeroBody")}
        imageAlt={tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsHeroImageAlt")}
        kompisLabel={tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisCta")}
        kompisQuery={tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisHelp")}
      />
    ),
    children: ({ locale, t, tApp }) => {
      const labels = buildCspLinkLabels(t);
      labels.title = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksCreateTitle");
      labels.howItWorks = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksHowItWorks");
      labels.existingTitle = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksTitle");
      labels.existingEmpty = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksEmpty");
      labels.failClosed = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksFailClosed");
      labels.error = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksLoadError");
      labels.submit = tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsSubmit");
      labels.tabMine = tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsTabMine");
      labels.tabCreate = tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsTabCreate");
      labels.channels = {
        ...labels.channels,
        partner_code: tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsSellerCode"),
      };
      const merchantLinks = merchantLinkRows({
        companies,
        catalog,
        generalLabel: tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsGeneralLink"),
        unavailable: tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsMerchantLinkUnavailable"),
        notCertified: tApp("customerApp.salesPartnerCommercial.approvedSeller.campaignsMerchantNotCertified"),
      });
      const guide = buildLinkGuide(t);
      return (
        <Suspense
          fallback={
            <div className="flex min-h-[200px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          }
        >
        <CertifiedSalesPartnerLinkPanel
          labels={labels}
          locale={locale}
          campaign={campaignLabels(tApp)}
          companies={companies}
          merchantLinks={merchantLinks}
          aipifyProgramName={tApp("customerApp.salesPartnerCommercial.sellerProducts.navAipify")}
          attribution={{
            ...guide,
            title: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksGuideTitle"),
            body: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksGuideBody"),
            recordedTitle: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksRecordedTitle"),
            recordedBody: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksRecordedBody"),
            visitsNote: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksVisitsNote"),
            flowTitle: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksFlowTitle"),
            flowBody: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksFlowBody"),
          }}
        />
        </Suspense>
      );
    },
  });
}
