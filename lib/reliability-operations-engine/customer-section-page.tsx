import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { SystemHealthPanel } from "@/components/app/system-health";
import { buildSystemHealthLabels } from "@/lib/reliability-operations-engine/labels";
import type { Rel604CustomerSection } from "@/lib/reliability-operations-engine/config";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export async function SystemHealthSectionPage({ activeSection }: { activeSection: Rel604CustomerSection }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(
    locale,
    "systemHealth",
    activeSection === "support" ? ["portalStructure"] : [],
  );
  const t = createTranslator(dict);
  const labels = buildSystemHealthLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  return (
    <div className="space-y-4">
      {activeSection === "support" ? (
        <div className="flex justify-end px-6 pt-6">
          <HomeKompisHelpButton
            label={askKompis}
            query={`${askKompis}: ${labels.sections.support}`}
          />
        </div>
      ) : null}
      <SystemHealthPanel labels={labels} activeSection={activeSection} />
    </div>
  );
}
