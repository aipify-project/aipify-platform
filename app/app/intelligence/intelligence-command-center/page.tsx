import { IntelligenceCommandCenterPanel } from "@/components/app/app-portal/IntelligenceCommandCenterPanel";
import { buildICCLabels } from "@/lib/app-portal/intelligence-command-center";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function IntelligenceCommandCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildICCLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <IntelligenceCommandCenterPanel labels={labels} />
    </div>
  ));
}
