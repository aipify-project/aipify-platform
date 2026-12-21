import { PredictiveIntelligencePanel } from "@/components/app/app-portal/PredictiveIntelligencePanel";
import { buildPredictiveIntelligenceLabels } from "@/lib/app-portal/predictive-intelligence";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function PredictiveIntelligencePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildPredictiveIntelligenceLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <PredictiveIntelligencePanel labels={labels} />
    </div>
  ));
}
