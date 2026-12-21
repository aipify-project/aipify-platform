import { IndustryBlueprintsCatalogPanel } from "@/components/app/industry-blueprints";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function IndustryBlueprintsCatalogPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "industryBlueprints");
  const t = createTranslator(dict);
  const p = "customerApp.industryBlueprints";

  return wrapAssistantPageWithKompis(t(`${p}.catalogTitle`), (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t(`${p}.catalogTitle`)}</h1>
        <p className="mt-2 text-gray-600">{t(`${p}.catalogSubtitle`)}</p>
      </div>
      <IndustryBlueprintsCatalogPanel
        labels={{
          loading: t(`${p}.loading`),
          back: t(`${p}.back`),
          noBlueprints: t(`${p}.noBlueprints`),
        }}
      />
    </div>
  ));
}
