import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { LearningCenterPanel } from "@/components/app/organizational-learning-operations";
import { buildOrganizationalLearningLabels } from "@/lib/customer-organizational-learning-operations";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function LearningCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "organizationalLearningOperations", [
    "portalStructure",
  ]);
  const t = createTranslator(dict);
  const labels = buildOrganizationalLearningLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <LearningCenterPanel backHref="/app" labels={labels} />
    </div>
  );
}
