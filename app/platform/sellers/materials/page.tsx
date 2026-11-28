import { PlatformMarketingMaterialsCenter } from "@/components/platform/marketing-materials/PlatformMarketingMaterialsCenter";
import { PlatformSellersHubShell } from "@/components/platform/sellers/PlatformSellersHubShell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildMarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import { buildPlatformSellersHubLabels } from "@/lib/platform/sellers-hub-labels";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export default async function PlatformSellersMaterialsPage() {
  const locale = await getLocale();
  const dictionary = await getDictionary(locale, ["common", "platform"]);
  const t = createTranslator(dictionary);
  const hub = buildPlatformSellersHubLabels(t);
  const labels = buildMarketingMaterialsLabels(t);

  return (
    <PlatformSellersHubShell labels={hub}>
      <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-4`}>
        <PlatformMarketingMaterialsCenter labels={labels} locale={locale} />
      </div>
    </PlatformSellersHubShell>
  );
}
