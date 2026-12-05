import { KnowledgeCenterWorkspace } from "@/components/platform/platform-kompis-knowledge-video";
import { PlatformKompisHubShell } from "@/components/platform/platform-kompis/PlatformKompisHubShell";
import { buildKnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
import { buildKnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import { buildPlatformKnowledgeAdminLabels } from "@/lib/platform-knowledge-evolution/admin/admin-labels";
import {
  buildPlatformKompisAudienceLabels,
  buildPlatformKompisHubLabels,
} from "@/lib/platform-kompis/labels";
import { buildKompisKnowledgeVideoAdminLabels } from "@/lib/platform-kompis-knowledge-video";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformKnowledgeEvolutionCenterPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformKompisHubShell labels={buildPlatformKompisHubLabels(t, locale)}>
      <KnowledgeCenterWorkspace
        backHref="/platform/kompis-ai"
        locale={locale}
        evolutionLabels={buildKnowledgeEvolutionCenterLabels(t)}
        videoLabels={buildKompisKnowledgeVideoAdminLabels(t)}
        faqLabels={buildPlatformKnowledgeAdminLabels(t)}
        csvImportLabels={buildKnowledgeCsvImportLabels(t)}
        audienceLabels={buildPlatformKompisAudienceLabels(t)}
        audiencesGroupLabel={t("platform.platformKompis.audiencesGroup")}
        audiencesPendingNote={t("platform.platformKompis.audiencesPendingPersistence")}
        navAriaLabel={t("platform.knowledge.centerNav.aria")}
        centerNavLabels={{
          overview: t("platform.knowledge.centerNav.overview"),
          faq: t("platform.knowledge.centerNav.faq"),
          articles: t("platform.knowledge.centerNav.articles"),
          videos: t("platform.knowledge.centerNav.videos"),
          evolution: t("platform.knowledge.centerNav.evolution"),
          classification: t("platform.knowledge.centerNav.classification"),
          history: t("platform.knowledge.centerNav.history"),
        }}
      />
    </PlatformKompisHubShell>
  );
}
