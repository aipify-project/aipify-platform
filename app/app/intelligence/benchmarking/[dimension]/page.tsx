import { EnterpriseBenchmarkingDimensionPanel } from "@/components/app/app-portal/EnterpriseBenchmarkingDimensionPanel";
import { buildEnterpriseBenchmarkingLabels } from "@/lib/app-portal/enterprise-benchmarking";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type Props = { params: Promise<{ dimension: string }> };

export default async function EnterpriseBenchmarkingDimensionPage({ params }: Props) {
  const { dimension } = await params;
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildEnterpriseBenchmarkingLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <EnterpriseBenchmarkingDimensionPanel labels={labels} dimensionKey={dimension} />
    </div>
  ));
}
