import { MarketObservatoryPanel } from "@/components/app/market-intelligence-operations";
import { buildMarketObservatoryLabels } from "@/lib/market-intelligence-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function MarketIntelligencePage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "marketIntelligenceOperations");
  const labels = buildMarketObservatoryLabels(createTranslator(dict));
  return wrapAssistantPageWithKompis(
    labels.title,
    <MarketObservatoryPanel backHref="/app" labels={labels} />,
  );
}
