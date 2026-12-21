import { Suspense } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { SalesPartnerEmailTemplatesAdminPanel } from "@/components/app/sales-partner-commercial";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SalesPartnerEmailTemplatesSettingsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildSalesPartnerCommercialLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.emailAdminTitle}`}
        />
      </div>
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerEmailTemplatesAdminPanel labels={labels} locale={locale} />
    </Suspense>
    </div>
  );
}
