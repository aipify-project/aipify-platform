import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { RevenueGrowthNav } from "@/components/app/revenue-growth-center";
import { buildRevenueGrowthCenterLabels } from "@/lib/revenue-growth-center/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function RevenueGrowthLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "revenueGrowthCenter", ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildRevenueGrowthCenterLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <RevenueGrowthNav labels={labels.sections} />
      {children}
    </div>
  );
}
