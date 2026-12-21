import { CrossFunctionalIntelligencePanel } from "@/components/app/app-portal/CrossFunctionalIntelligencePanel";
import { buildCFILabels } from "@/lib/app-portal/cross-functional-intelligence";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function CrossFunctionalIntelligencePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildCFILabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <CrossFunctionalIntelligencePanel labels={labels} />
    </div>
  ));
}
