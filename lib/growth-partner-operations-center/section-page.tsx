import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { GrowthPartnerOperationsCenterPanel } from "@/components/app/growth-partner-operations-center";
import { buildGrowthPartnerOperationsCenterLabels } from "@/lib/growth-partner-operations-center/labels";
import type { GrowthPartnerOpsSection } from "@/lib/growth-partner-operations-center";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

function sectionTitle(
  labels: ReturnType<typeof buildGrowthPartnerOperationsCenterLabels>,
  activeSection: GrowthPartnerOpsSection,
): string {
  const section = (labels as Record<string, unknown>)[activeSection];
  if (section && typeof section === "object" && "title" in section) {
    const title = (section as { title?: unknown }).title;
    if (typeof title === "string" && title.trim()) return title;
  }
  return labels.title;
}

export async function GrowthPartnerOpsSectionPage({
  activeSection,
}: {
  activeSection: GrowthPartnerOpsSection;
}) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(
    locale,
    "growthPartnerOperationsCenter",
    ["portalStructure"],
  );
  const t = createTranslator(dict);
  const labels = buildGrowthPartnerOperationsCenterLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const title = sectionTitle(labels, activeSection);

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
      <GrowthPartnerOperationsCenterPanel labels={labels} activeSection={activeSection} locale={locale} />
    </div>
  );
}
