import { WorkflowProcessPanel } from "@/components/app/workflow-process-operations";
import { buildWorkflowProcessLabels } from "@/lib/customer-workflow-process-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function WorkflowCenterPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "workflowProcessOperations");
  const labels = buildWorkflowProcessLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.title, <WorkflowProcessPanel backHref="/app" labels={labels} />);
}
