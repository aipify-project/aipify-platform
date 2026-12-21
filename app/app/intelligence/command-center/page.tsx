import { AbosCommandCenterPanel } from "@/components/app/app-portal/AbosCommandCenterPanel";
import { buildAbosCommandCenterLabels } from "@/lib/app-portal/abos-command-center";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function AbosCommandCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildAbosCommandCenterLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <AbosCommandCenterPanel labels={labels} />
    </div>
  ));
}
