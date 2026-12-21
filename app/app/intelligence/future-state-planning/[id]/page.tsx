import { FutureStatePlanningDetailPanel } from "@/components/app/app-portal/FutureStatePlanningDetailPanel";
import { buildFutureStatePlanningLabels } from "@/lib/app-portal/future-state-planning";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type Props = { params: Promise<{ id: string }> };

export default async function FutureStatePlanningDetailPage({ params }: Props) {
  const { id } = await params;
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildFutureStatePlanningLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <FutureStatePlanningDetailPanel planId={id} labels={labels} />
    </div>
  ));
}
