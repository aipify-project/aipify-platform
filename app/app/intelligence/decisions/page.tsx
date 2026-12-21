import { DecisionIntelligenceCenterPanel } from "@/components/app/decision-intelligence-center";
import { buildDecisionIntelligenceCenterLabels } from "@/lib/decision-intelligence-center/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function DecisionIntelligenceCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "decisionIntelligenceCenter");
  const t = createTranslator(dict);
  const labels = buildDecisionIntelligenceCenterLabels(t);

  return wrapAssistantPageWithKompis(labels.title, (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <DecisionIntelligenceCenterPanel labels={labels} />
    </div>
  ));
}
