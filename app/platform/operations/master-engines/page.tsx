import { MasterEngineInventoryPanel } from "@/components/platform/master-engine-inventory";
import { PlatformDriftHubShell } from "@/components/platform/drift/PlatformDriftHubShell";
import { buildMasterEngineInventoryLabels } from "@/lib/platform/master-engine-inventory";
import { DRIFT_OPERATIONS_HUB_ID } from "@/lib/platform/drift-hub";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformMasterEngineInventoryPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformDriftHubShell hub={DRIFT_OPERATIONS_HUB_ID}>
      <MasterEngineInventoryPanel
        backHref="/platform"
        locale={locale}
        labels={buildMasterEngineInventoryLabels(t)}
      />
    </PlatformDriftHubShell>
  );
}
