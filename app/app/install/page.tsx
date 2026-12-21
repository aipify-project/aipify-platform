import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyCompanionBriefingBanner } from "@/components/app/briefing";
import { InstallDiscoveryCenterPanel } from "@/components/app/install-discovery";
import { buildCompanionBriefingLabels } from "@/lib/app/companion-briefing-labels";
import { buildInstallDiscoveryLabels } from "@/lib/install-discovery/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function AppInstallPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings", "dashboard", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildInstallDiscoveryLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-6">
        <div className="min-w-0 flex-1">
          <AipifyCompanionBriefingBanner context="install" labels={buildCompanionBriefingLabels(t)} />
        </div>
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <InstallDiscoveryCenterPanel labels={labels} />
    </div>
  );
}
