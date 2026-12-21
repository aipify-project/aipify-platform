import { ExecutiveForesightDetailPanel } from "@/components/app/app-portal/ExecutiveForesightDetailPanel";
import { buildExecutiveForesightLabels } from "@/lib/app-portal/executive-foresight";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type PageProps = { params: Promise<{ id: string }> };

export default async function ExecutiveForesightDetailPage({ params }: PageProps) {
  const { id } = await params;
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildExecutiveForesightLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <ExecutiveForesightDetailPanel observationId={id} labels={labels} />
    </div>
  ));
}
