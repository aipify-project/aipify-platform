import { ExecutionOperationsPanel } from "@/components/app/execution-operations";
import { buildExecutionOperationsLabels } from "@/lib/execution-operations/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function ExecutionActionsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const labels = buildExecutionOperationsLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.actionsTitle, (
    <ExecutionOperationsPanel
      labels={labels}
      initialTab="overview"
      titleOverride={labels.actionsTitle}
      subtitleOverride={labels.actionsSubtitle}
      visibleTabs={["overview", "pending_actions", "approved_actions", "execution_history", "permissions", "approvals"]}
    />
  ));
}
