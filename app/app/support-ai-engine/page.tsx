import { CompanionBriefingPageIntro } from "@/components/app/briefing";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { SupportAiEngineDashboardPanel } from "@/components/app/support-ai-engine";
import { buildCompanionBriefingLabels } from "@/lib/app/companion-briefing-labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SupportAiEnginePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "supportAiEngine", [
    "portalStructure",
    "support",
  ]);
  const t = createTranslator(dict);
  const p = "customerApp.supportAiEngine";
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${t(`${p}.title`)}`}
        />
      </div>
      <CompanionBriefingPageIntro
        title={t(`${p}.title`)}
        subtitle={t(`${p}.subtitle`)}
        context="support"
        labels={buildCompanionBriefingLabels(t)}
      />
      <SupportAiEngineDashboardPanel
        labels={{
          loading: t(`${p}.loading`),
          knowledgeCenter: t(`${p}.knowledgeCenter`),
          adminAssistant: t(`${p}.adminAssistant`),
          secureAiActions: t(`${p}.secureAiActions`),
          supportEngine: t(`${p}.supportEngine`),
          openCases: t(`${p}.openCases`),
          pendingApprovals: t(`${p}.pendingApprovals`),
          escalatedCases: t(`${p}.escalatedCases`),
          aiResponses: t(`${p}.aiResponses`),
          responseModes: t(`${p}.responseModes`),
          defaultMode: t(`${p}.defaultMode`),
          autoFaq: t(`${p}.autoFaq`),
          enabled: t(`${p}.enabled`),
          disabled: t(`${p}.disabled`),
          openCasesList: t(`${p}.openCasesList`),
          pendingApprovalsList: t(`${p}.pendingApprovalsList`),
          supportMetrics: t(`${p}.supportMetrics`),
          aiStatistics: t(`${p}.aiStatistics`),
          escalationRate: t(`${p}.escalationRate`),
          aiUsageRate: t(`${p}.aiUsageRate`),
          approvalRate: t(`${p}.approvalRate`),
          avgResponseTime: t(`${p}.avgResponseTime`),
          automaticSent: t(`${p}.automaticSent`),
          draftsPending: t(`${p}.draftsPending`),
          escalatedResponses: t(`${p}.escalatedResponses`),
          knowledgeGaps: t(`${p}.knowledgeGaps`),
          principles: t(`${p}.principles`),
          noCases: t(`${p}.noCases`),
          noApprovals: t(`${p}.noApprovals`),
          approve: t(`${p}.approve`),
          send: t(`${p}.send`),
          supportTiers: t(`${p}.supportTiers`),
          kcConnection: t(`${p}.kcConnection`),
          successCriteria: t(`${p}.successCriteria`),
          trustConnection: t(`${p}.trustConnection`),
          dogfooding: t(`${p}.dogfooding`),
          loadError: t("customerApp.supportAiEngine.loadError"),
          retry: t("customerApp.supportAiEngine.retry"),
          approveError: t("customerApp.supportAiEngine.approveError"),
          sendError: t("customerApp.supportAiEngine.sendError"),
        }}
      />
    </div>
  );
}
