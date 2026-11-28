import { SellerMarketingMaterialsCenter } from "@/components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildMarketingMaterialsLabels } from "@/lib/marketing-materials/labels";

/** Canonical seller materials route — Markedsmateriell Master V1. */
export default async function SalesPartnerMaterialsPage() {
  const locale = await getLocale();
  const dictionary = await getDictionary(locale, ["common", "platform"]);
  const t = createTranslator(dictionary);
  const labels = buildMarketingMaterialsLabels(t);

  return <SellerMarketingMaterialsCenter labels={labels} locale={locale} />;
}
