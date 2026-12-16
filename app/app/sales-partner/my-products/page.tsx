import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  SalesPartnerGrowWithAipifyPanel,
  SalesPartnerSellerSalesProductsPanel,
} from "@/components/app/sales-partner-commercial";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { buildGrowWithAipifyModel } from "@/lib/sales-partner-commercial-product/grow-with-aipify";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { createClient } from "@/lib/supabase/server";
import { loadSellerAipifyCatalogForPanel } from "@/lib/sales-partner-commercial-product/seller-aipify-catalog-load";

/**
 * Seller "My sales products" — rows from authorized published register only.
 * Empty until Core product commission register is YES-applied and published.
 */
export default async function SalesPartnerMyProductsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/my-products");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }


  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const labels = buildSalesPartnerCommercialLabels(createTranslator(dict));
  const growModel = buildGrowWithAipifyModel({ audience: "seller", access: null });

  const supabase = await createClient();
  const catalog = await loadSellerAipifyCatalogForPanel({ supabase, locale });

  return (
    <div className={AppLayoutClasses.pageWidth}>
      <div className="space-y-6 px-4 sm:px-6 lg:px-8 py-6">
        <Suspense
          fallback={
            <div className="flex min-h-[320px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          }
        >
          <SalesPartnerSellerSalesProductsPanel
            labels={labels}
            sellerActive={catalog.sellerActive}
            trackingReady={catalog.coreReady}
            generalReferralToken={catalog.generalReferralToken}
            referralChannel={catalog.referralChannel}
            products={catalog.products}
            promoteAllowedByProductKey={catalog.promoteAllowedByProductKey}
          />
        </Suspense>
        <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />
      </div>
    </div>
  );
}
