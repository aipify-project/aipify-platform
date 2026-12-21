import { PredictiveIntelligenceDetailPanel } from "@/components/app/app-portal/PredictiveIntelligenceDetailPanel";
import { buildPredictiveIntelligenceLabels } from "@/lib/app-portal/predictive-intelligence";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type PageProps = { params: Promise<{ id: string }> };

export default async function PredictiveIntelligenceDetailPage({ params }: PageProps) {
  const { id } = await params;
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildPredictiveIntelligenceLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <PredictiveIntelligenceDetailPanel labels={labels} predictionId={id} />
    </div>
  ));
}
