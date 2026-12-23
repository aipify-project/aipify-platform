import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SellerSalesGuide } from "@/components/app/sales-partner-commercial/SellerSalesGuide";
import { SellerSalesGuideHero } from "@/components/app/sales-partner-commercial/SellerSalesGuideHero";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildSalesGuideLabels } from "@/lib/sales-guide/labels";
import { loadSalesGuideLocalePack } from "@/lib/sales-guide/load-content";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const LEGACY_STEP_ARTICLE: Record<string, string> = {
  find: "SG01",
  contact: "SG11",
  listen: "SG16",
  show: "SG21",
  share: "SG33",
  follow: "SG36",
};

export default async function SalesPartnerToolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/tools");
  const params = await searchParams;
  const section = typeof params.section === "string" ? params.section : null;
  if (section === "library") redirect("/app/sales-partner/materials");
  const step = typeof params.step === "string" ? params.step : null;
  if (step && LEGACY_STEP_ARTICLE[step] && typeof params.article !== "string") {
    redirect(`/app/sales-partner/tools?article=${LEGACY_STEP_ARTICLE[step]}`);
  }

  const locale = await getLocale();
  const appDict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const tApp = createTranslator(appDict);
  const pack = loadSalesGuideLocalePack(locale);
  const labels = buildSalesGuideLabels(tApp);

  return renderAppSellerSection({
    titleKey: "toolsTitle",
    subtitleKey: "toolsIntro",
    hero: (
      <SellerSalesGuideHero
        title={tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideHeroTitle")}
        body={tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideHeroBody")}
        imageAlt={tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideHeroAlt")}
        kompisLabel={tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideKompisCta")}
        kompisQuery={tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideKompisHelp")}
      />
    ),
    children: () =>
      pack ? (
        <Suspense
          fallback={
            <div className="flex min-h-[200px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          }
        >
          <SellerSalesGuide pack={pack} labels={labels} />
        </Suspense>
      ) : (
        <div className="space-y-2 rounded-2xl border border-[#E4DDF5] bg-white p-5">
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
            {tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideUnavailableTitle")}
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {tApp("customerApp.salesPartnerCommercial.approvedSeller.salesGuideUnavailableBody")}
          </p>
        </div>
      ),
  });
}
