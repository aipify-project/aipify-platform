import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { GrowthPartnerOperationsCenterPanel } from "@/components/app/growth-partner-operations-center";
import { buildGrowthPartnerOperationsCenterLabels } from "@/lib/growth-partner-operations-center/labels";
import type { GrowthPartnerOpsSection } from "@/lib/growth-partner-operations-center";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export async function GrowthPartnerOpsSectionPage({
  activeSection,
}: {
  activeSection: GrowthPartnerOpsSection;
}) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(
    locale,
    "growthPartnerOperationsCenter",
    activeSection === "support" ? ["portalStructure"] : [],
  );
  const t = createTranslator(dict);
  const labels = buildGrowthPartnerOperationsCenterLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      {activeSection === "support" ? (
        <div className="flex justify-end px-6 pt-6">
          <HomeKompisHelpButton
            label={askKompis}
            query={`${askKompis}: ${labels.support.title}`}
          />
        </div>
      ) : null}
      <GrowthPartnerOperationsCenterPanel labels={labels} activeSection={activeSection} locale={locale} />
    </div>
  );
}
