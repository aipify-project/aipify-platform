import { AbsenceCoverageSettingsPanel } from "@/components/app/absence-coverage/AbsenceCoverageSettingsPanel";
import { buildAbsenceCoverageLabels } from "@/lib/absence-coverage-engine/labels";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function AbsenceCoverageSettingsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "absenceCoverage");
  const t = createTranslator(dict);
  const labels = buildAbsenceCoverageLabels(t);

  return wrapAssistantPageWithKompis(labels.settingsTitle, (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-aipify-text">{labels.settingsTitle}</h1>
        <p className="mt-2 text-aipify-text-secondary">{labels.settingsSubtitle}</p>
      </div>
      <AbsenceCoverageSettingsPanel labels={labels} />
    </div>
  ));
}
