import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { LicenseSubscriptionManagementPanel } from "@/components/app/license-management";
import { buildLicenseManagementLabels } from "@/lib/license-management/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function CustomerLicensesPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildLicenseManagementLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <LicenseSubscriptionManagementPanel labels={labels} />
    </div>
  );
}
