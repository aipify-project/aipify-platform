import { BusinessPackKnowledgeEngineDashboardPanel } from "@/components/app/business-pack-knowledge-engine";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function BusinessPackKnowledgeEnginePage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "businessPackKnowledgeEngine", [
    "portalStructure",
  ]);
  const t = createTranslator(dict);
  const p = "customerApp.businessPackKnowledgeEngine";
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  const labels: Record<string, string> = {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    loading: t(`${p}.loading`),
    engineTitle: t(`${p}.engineTitle`),
    packDefinitions: t(`${p}.packDefinitions`),
    knowledgeArticles: t(`${p}.knowledgeArticles`),
    feedbackRecords: t(`${p}.feedbackRecords`),
    openGaps: t(`${p}.openGaps`),
    auditEvents: t(`${p}.auditEvents`),
    knowledgeStructure: t(`${p}.knowledgeStructure`),
    governance: t(`${p}.governance`),
    catalogTitle: t(`${p}.catalogTitle`),
    viewKnowledgeCenter: t(`${p}.viewKnowledgeCenter`),
    articles: t(`${p}.articles`),
    topSearches: t(`${p}.topSearches`),
    forbiddenTitle: t(`${p}.forbiddenTitle`),
    successCriteria: t(`${p}.successCriteria`),
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
          <p className="mt-2 text-sm text-gray-600">{labels.subtitle}</p>
        </div>
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </header>
      <BusinessPackKnowledgeEngineDashboardPanel labels={labels} />
    </div>
  );
}
