import { SimulationOperationsPanel } from "@/components/app/simulation-operations";
import { buildSimulationOperationsLabels } from "@/lib/simulation-operations/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function SimulationDecisionLabPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const labels = buildSimulationOperationsLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.decisionLabTitle, (
    <SimulationOperationsPanel
      labels={labels}
      initialTab="decision_lab"
      titleOverride={labels.decisionLabTitle}
      subtitleOverride={labels.decisionLabSubtitle}
      visibleTabs={["decision_lab", "comparisons", "forecasts", "executive"]}
    />
  ));
}
