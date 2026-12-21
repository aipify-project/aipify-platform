import { BusinessImprovementCenterPanel } from "@/components/app/business-improvement-center";
import { buildBusinessImprovementCenterLabels } from "@/lib/business-improvement-center/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function BusinessImprovementCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "businessImprovementCenter");
  const t = createTranslator(dict);
  const labels = buildBusinessImprovementCenterLabels(t);

  return wrapAssistantPageWithKompis(labels.title, (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <BusinessImprovementCenterPanel labels={labels} />
    </div>
  ));
}
