import { FinanceOperationsPanel } from "@/components/app/finance-operations";
import { buildFinanceOperationsLabels } from "@/lib/finance-operations/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function FinancePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const t = createTranslator(dict);
  const labels = buildFinanceOperationsLabels(t);

  return wrapAssistantPageWithKompis(labels.title, <FinanceOperationsPanel labels={labels} />);
}
