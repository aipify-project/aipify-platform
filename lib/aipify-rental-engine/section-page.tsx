import { AipifyRentalPanel } from "@/components/app/aipify-rental";
import { buildAipifyRentalLabels } from "@/lib/aipify-rental-engine/labels";
import type { AipifyRentalSection } from "@/lib/aipify-rental-engine/config";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export async function AipifyRentalSectionPage({
  activeSection,
}: {
  activeSection: AipifyRentalSection;
}) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "aipifyRental");
  const t = createTranslator(dict);
  const labels = buildAipifyRentalLabels(t);

  return <AipifyRentalPanel labels={labels} activeSection={activeSection} />;
}
