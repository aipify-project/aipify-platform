import { FederationPanel } from "@/components/app/federation-operations";
import { buildFederationLabels } from "@/lib/customer-federation-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function FederationPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "federationOperations");
  const labels = buildFederationLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(labels.title, <FederationPanel backHref="/app" labels={labels} />);
}
