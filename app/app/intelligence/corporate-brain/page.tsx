import { CorporateBrainCenterPanel } from "@/components/app/corporate-brain-center";
import { buildCorporateBrainCenterLabels } from "@/lib/corporate-brain-center/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function CorporateBrainPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "corporateBrainCenter");
  const t = createTranslator(dict);
  const labels = buildCorporateBrainCenterLabels(t);

  return wrapAssistantPageWithKompis(labels.title, (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <CorporateBrainCenterPanel labels={labels} />
    </div>
  ));
}
