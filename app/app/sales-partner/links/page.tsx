import { redirect } from "next/navigation";
import { CertifiedSalesPartnerLinkPanel } from "@/components/partners-portal/CertifiedSalesPartnerLinkPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { SalesPartnerSellerMerchantLinksPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSellerMerchantLinksPanel";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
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
    const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase });
    const catalog = await loadSellerMerchantCatalogForPanel({ supabase, companies });
    const rows: Array<{
      id: string;
      title: string;
      path: string | null;
      unavailable: string | null;
    }> = [];

    for (const company of companies) {
      const token = company.referralToken?.trim() || null;
      rows.push({
        id: `general:${company.companyId}`,
        title: company.displayName,
        path: token ? `/r/${encodeURIComponent(token)}` : null,
        unavailable: token ? null : labels.sellerProductsLinkUnavailable,
      });
    }

    const seenFamilies = new Set<string>();
    for (const product of catalog.products) {
      const productKey = product.id.includes("::") ? product.id.split("::")[0] ?? product.id : product.id;
      if (seenFamilies.has(productKey)) continue;
      seenFamilies.add(productKey);
      const token = product.referralToken?.trim() || null;
      const certified = catalog.promoteAllowedByProductKey[productKey] === true;
      const path =
        token && certified
          ? `/r/${encodeURIComponent(token)}/p/${encodeURIComponent(productKey)}`
          : null;
      rows.push({
        id: productKey,
        title: product.draft.productName,
        path,
        unavailable: path
          ? null
          : certified
            ? labels.sellerProductsLinkUnavailable
            : labels.sellerProductsApprovedNotCertified,
      });
    }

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

  return renderAppSellerSection({
    titleKey: "linksTitle",
    subtitleKey: "linksIntro",
    kompisLabel: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisCta"),
    kompisQuery: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisHelp"),
    helpText: tApp("customerApp.salesPartnerCommercial.approvedSeller.linksKompisHelp"),
    children: ({ locale, t, tApp }) => {
      const labels = buildCspLinkLabels(t);
      labels.title = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksCreateTitle");
      labels.howItWorks = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksHowItWorks");
      labels.existingTitle = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksTitle");
      labels.existingEmpty = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksEmpty");
      labels.failClosed = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksFailClosed");
      labels.error = tApp("customerApp.salesPartnerCommercial.approvedSeller.linksLoadError");
      labels.channels = {
        ...labels.channels,
        partner_code: tApp("customerApp.salesPartnerCommercial.approvedSeller.leadsSellerCode"),
      };
      const guide = buildLinkGuide(t);
      return (
        <CertifiedSalesPartnerLinkPanel
          labels={labels}
          locale={locale}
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
      );
    },
  });
}
