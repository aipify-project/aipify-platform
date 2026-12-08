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
import { buildKompisActionLabelCatalog } from "@/lib/kompis-navigation";
import { getCustomerAppPageDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildKnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";

export default async function PlatformKnowledgeEvolutionCenterPage() {
  const locale = await getLocale();
  // Platform + APP portalStructure + partners so Core Action Registry labelKeys resolve.
  const dict = await getCustomerAppPageDictionary(locale, {
    splits: ["portalStructure"],
    namespaces: ["platform", "partnersPortal"],
  });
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
        translationLabels={buildKnowledgeTranslationLabels(t)}
        audienceLabels={buildPlatformKompisAudienceLabels(t)}
        audiencesGroupLabel={t("platform.platformKompis.audiencesGroup")}
        audiencesPendingNote={t("platform.platformKompis.audiencesPendingPersistence")}
        navAriaLabel={t("platform.knowledge.centerNav.aria")}
        actionLabels={buildKompisActionLabelCatalog(t)}
        centerNavLabels={{
          overview: t("platform.knowledge.centerNav.overview"),
          faq: t("platform.knowledge.centerNav.faq"),
          articles: t("platform.knowledge.centerNav.articles"),
          videos: t("platform.knowledge.centerNav.videos"),
          evolution: t("platform.knowledge.centerNav.evolution"),
          classification: t("platform.knowledge.centerNav.classification"),
          history: t("platform.knowledge.centerNav.history"),
          jobs: t("platform.knowledge.centerNav.jobs"),
        }}
      />
    </PlatformKompisHubShell>
  );
}
