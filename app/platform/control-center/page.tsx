import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { EnterpriseControlCenterPanel } from "@/components/platform/control-center/EnterpriseControlCenterPanel";
import {
  buildEnterpriseControlCenterBundle,
  listControlCenterTelemetryGaps,
} from "@/lib/platform/control-center";
import { buildEnterpriseControlCenterLabels } from "@/lib/platform/control-center/labels";
import { buildMasterEngineInventoryLabels } from "@/lib/platform/master-engine-inventory";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Enterprise Control Center — canonical Platform ops hub (Agent 3).
 * Reuses #974 inventory API. Robots/sends remain fail-closed.
 */
export default async function PlatformControlCenterPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const params = (await searchParams) ?? {};
  const bundle = buildEnterpriseControlCenterBundle();
  const labels = buildEnterpriseControlCenterLabels(t);
  const engineLabels = buildMasterEngineInventoryLabels(t);
  const telemetryGaps = listControlCenterTelemetryGaps();

  const gateLabels: Record<string, string> = {};
  for (const gate of bundle.communicationGates) {
    gateLabels[gate.id] = t(gate.labelKey);
  }
  const linkLabels: Record<string, string> = {};
  for (const link of [...bundle.quickLinks, ...bundle.opsHubLinks]) {
    linkLabels[link.href] = t(link.labelKey);
  }

  return (
    <PlatformPageFrame>
      <EnterpriseControlCenterPanel
        initialTab={params.tab ?? "engines"}
        locale={locale}
        labels={labels}
        engineLabels={engineLabels}
        bundle={bundle}
        telemetryGaps={telemetryGaps}
        gateLabels={gateLabels}
        linkLabels={linkLabels}
      />
    </PlatformPageFrame>
  );
}
