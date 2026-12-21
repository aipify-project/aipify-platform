import { WorkflowsPanel } from "@/components/app/organizational-intelligence/WorkflowsPanel";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function WorkflowsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["dashboard"]);
  const t = createTranslator(dict);

  return wrapAssistantPageWithKompis(t("customerApp.workflows.title"), (
    <WorkflowsPanel
      labels={{
        title: t("customerApp.workflows.title"),
        subtitle: t("customerApp.workflows.subtitle"),
        loading: t("customerApp.workflows.loading"),
        back: t("customerApp.workflows.back"),
        empty: t("customerApp.workflows.empty"),
        addWorkflow: t("customerApp.workflows.addWorkflow"),
        name: t("customerApp.workflows.name"),
        key: t("customerApp.workflows.key"),
        category: t("customerApp.workflows.category"),
        responseTime: t("customerApp.workflows.responseTime"),
        openItems: t("customerApp.workflows.openItems"),
        insightsLink: t("customerApp.workflows.insightsLink"),
      }}
    />
  ));
}
