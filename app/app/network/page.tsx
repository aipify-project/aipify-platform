import { EnterpriseNetworkPanel } from "@/components/app/enterprise-network-operations";
import { buildEnterpriseNetworkLabels } from "@/lib/customer-enterprise-network-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function EnterpriseNetworkPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "enterpriseNetworkOperations");
  const labels = buildEnterpriseNetworkLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.title, <EnterpriseNetworkPanel backHref="/app" labels={labels} />);
}
