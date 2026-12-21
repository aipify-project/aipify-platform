import { ExecutiveCopilotPanel } from "@/components/app/executive-copilot-operations";
import { buildExecutiveCopilotLabels } from "@/lib/customer-executive-copilot-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function ExecutiveCopilotBoardReportsPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "executiveCopilotOperations");
  const labels = buildExecutiveCopilotLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.boardReportsTitle, (
    <ExecutiveCopilotPanel
      backHref="/app/executive-copilot"
      initialTab="reports"
      visibleTabs={["reports", "briefings", "execution", "overview"]}
      titleOverride={labels.boardReportsTitle}
      labels={labels}
    />
  ));
}
