import { ExecutiveCompanionPanel } from "@/components/app/app-portal/ExecutiveCompanionPanel";
import { buildExecutiveCompanionLabels } from "@/lib/app-portal/executive-companion";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function ExecutiveCompanionPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildExecutiveCompanionLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <ExecutiveCompanionPanel labels={labels} />
    </div>
  ));
}
