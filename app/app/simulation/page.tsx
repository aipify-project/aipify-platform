import { SimulationOperationsPanel } from "@/components/app/simulation-operations";
import { buildSimulationOperationsLabels } from "@/lib/simulation-operations/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function SimulationPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const labels = buildSimulationOperationsLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.title, <SimulationOperationsPanel labels={labels} />);
}
