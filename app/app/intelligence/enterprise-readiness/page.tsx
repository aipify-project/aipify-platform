import { EnterpriseReadinessPanel } from "@/components/app/app-portal/EnterpriseReadinessPanel";
import { buildEnterpriseReadinessLabels } from "@/lib/app-portal/enterprise-readiness";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function EnterpriseReadinessPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildEnterpriseReadinessLabels(t);
  return wrapAssistantPageWithKompis(labels.title, (
    <div className="p-6">
      <EnterpriseReadinessPanel labels={labels} />
    </div>
  ));
}
