import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { shouldUseTenantCommercialOwnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "@/lib/sales-partner-commercial-product/owner-module-tabs";
import { SalesPartnerSellerSalesProductsPanel } from "@/components/app/sales-partner-commercial";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { loadSellerAipifyCatalogForPanel } from "@/lib/sales-partner-commercial-product/seller-aipify-catalog-load";
import { readSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { loadSellerMerchantCatalogForPanel } from "@/lib/sales-partner-commercial-product/seller-merchant-catalog-load";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { renderSellerPageUnavailable } from "@/lib/app/approved-seller-native-host";
import { buildSellerCompanyScopeLabels } from "@/lib/sales-partner-commercial-product/seller-company-scope-labels";

/**
 * Canonical seller sellable-products surface for Aipify CSP sellers.
 * Core SALE + variant commission only — never the legacy partners marketing catalog.
 * Paid tenant commercial owners are redirected to their owner module.
 */
export default async function SalesPartnerProductsAdminPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/products");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    const { hasApprovedPersonalSellerHost, renderSellerPageUnavailable } = await import(
      "@/lib/app/approved-seller-native-host"
    );
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect(
      SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/products"] ??
        "/app/sales-partner/settings",
    );
  }

  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildSalesPartnerCommercialLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const supabase = await createClient();
  const [catalog, companiesRead] = await Promise.all([
    loadSellerAipifyCatalogForPanel({ supabase, locale }),
    readSellerAuthorizedCompaniesForPanel({ supabase }),
  ]);
  if (!companiesRead.ok) {
    return renderSellerPageUnavailable();
  }
  const authorizedCompanies = companiesRead.companies;
  const merchantCatalog = await loadSellerMerchantCatalogForPanel({
    supabase,
    companies: authorizedCompanies,
  });
  if (!merchantCatalog.ok) {
    return renderSellerPageUnavailable();
  }
  const aipifySuspended =
    catalog.aipifyLifecycle === "suspended_or_revoked" ||
    catalog.partnerStatus === "suspended" ||
    catalog.partnerStatus === "rejected" ||
    catalog.partnerStatus === "terminated";
  const sellerActive =
    authorizedCompanies.length > 0 || (!aipifySuspended && catalog.sellerActive);

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.sellerProductsTitle}`}
        />
      </div>
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerSellerSalesProductsPanel
        labels={labels}
        sellerActive={sellerActive}
        trackingReady={catalog.coreReady || merchantCatalog.products.length > 0 || authorizedCompanies.length > 0}
        generalReferralToken={catalog.generalReferralToken}
        referralChannel={catalog.referralChannel}
        referralPathStyle={catalog.referralPathStyle}
        products={[...catalog.products, ...merchantCatalog.products]}
        promoteAllowedByProductKey={{
          ...catalog.promoteAllowedByProductKey,
          ...merchantCatalog.promoteAllowedByProductKey,
        }}
        certificationStatusByProductKey={{
          ...catalog.certificationStatusByProductKey,
          ...merchantCatalog.certificationStatusByProductKey,
        }}
        aipifyLifecycle={catalog.aipifyLifecycle}
        authorizedCompanies={authorizedCompanies}
        companyScopeLabels={buildSellerCompanyScopeLabels(t)}
        locale={locale}
        commissionVisible={
          catalog.aipifyLifecycle === "fully_eligible" ||
          catalog.aipifyLifecycle === "approved_not_certified" ||
          authorizedCompanies.length > 0
        }
      />
    </Suspense>
    </div>
  );
}
