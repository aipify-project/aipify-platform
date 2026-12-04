import { KnowledgeCenterWorkspace } from "@/components/platform/platform-kompis-knowledge-video";
import { PlatformKompisHubShell } from "@/components/platform/platform-kompis/PlatformKompisHubShell";
import { buildKnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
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
        audienceLabels={buildPlatformKompisAudienceLabels(t)}
        audiencesGroupLabel={t("platform.platformKompis.audiencesGroup")}
        audiencesPendingNote={t("platform.platformKompis.audiencesPendingPersistence")}
      />
    </PlatformKompisHubShell>
  );
}
