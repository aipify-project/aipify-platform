import { ExecutiveForesightPanel } from "@/components/app/app-portal/ExecutiveForesightPanel";
import { buildExecutiveForesightLabels } from "@/lib/app-portal/executive-foresight";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function ExecutiveForesightPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildExecutiveForesightLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <ExecutiveForesightPanel labels={labels} />
    </div>
  ));
}
