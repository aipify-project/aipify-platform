import { KnowledgeEvolutionCenterPanel } from "@/components/platform/platform-knowledge-evolution";
import { PlatformKompisHubShell } from "@/components/platform/platform-kompis/PlatformKompisHubShell";
import { buildKnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
import {
  buildPlatformKompisAudienceLabels,
  buildPlatformKompisHubLabels,
} from "@/lib/platform-kompis/labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformKnowledgeEvolutionCenterPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformKompisHubShell labels={buildPlatformKompisHubLabels(t, locale)}>
      <KnowledgeEvolutionCenterPanel
        backHref="/platform/kompis-ai"
        labels={buildKnowledgeEvolutionCenterLabels(t)}
        audienceLabels={buildPlatformKompisAudienceLabels(t)}
        audiencesGroupLabel={t("platform.platformKompis.audiencesGroup")}
        audiencesPendingNote={t("platform.platformKompis.audiencesPendingPersistence")}
      />
    </PlatformKompisHubShell>
  );
}
