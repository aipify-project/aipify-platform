import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { InstallationsCenterPanel } from "@/components/app/installations/InstallationsCenterPanel";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function InstallationsPage() {
  const locale = await getLocale();
  const dict = {
    ...(await getCustomerAppDictionaryForSplits(locale, ["dashboard", "portalStructure"])),
    ...(await getDictionary(locale, ["branding"])),
  };
  const t = createTranslator(dict);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const title = t("customerApp.installations.title");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
    <InstallationsCenterPanel
      locale={locale}
      labels={{
        title: t("customerApp.installations.title"),
        subtitle: t("customerApp.installations.subtitle"),
        loading: t("customerApp.installations.loading"),
        empty: t("customerApp.installations.empty"),
        pulseLabel: t("branding.pulseLabel"),
        addInstall: t("customerApp.installations.addInstall"),
        viewDetails: t("customerApp.installations.viewDetails"),
        healthCheck: t("customerApp.installations.healthCheck"),
        columns: {
          platform: t("customerApp.installations.columns.platform"),
          health: t("customerApp.installations.columns.health"),
          heartbeat: t("customerApp.installations.columns.heartbeat"),
          version: t("customerApp.installations.columns.version"),
        },
      }}
    />
    </div>
  );
}
