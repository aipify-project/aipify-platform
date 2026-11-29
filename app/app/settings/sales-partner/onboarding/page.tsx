import { Suspense } from "react";
import { SalesPartnerOnboardingPanel } from "@/components/app/sales-partner-commercial";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SalesPartnerOnboardingPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  const labels = buildSalesPartnerCommercialLabels(t);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerOnboardingPanel labels={labels} licenseActive={false} />
    </Suspense>
  );
}
