import { FormsDataCollectionPanel } from "@/components/app/forms-data-collection";
import { buildFormsDataCollectionLabels } from "@/lib/forms-data-collection/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function FormsSubmissionsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const t = createTranslator(dict);
  const labels = buildFormsDataCollectionLabels(t);

  return wrapAssistantPageWithKompis(labels.title, <FormsDataCollectionPanel labels={labels} initialTab="submissions" />);
}
