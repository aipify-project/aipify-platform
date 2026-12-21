import type { ReactNode } from "react";
import { Suspense } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { ExecutiveCommandCenterLayoutShell } from "@/components/app/executive-command-center/ExecutiveCommandCenterLayoutShell";
import { buildExecutiveCommandCenterLabels } from "@/lib/executive-command-center-engine/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function ExecutiveCommandCenterLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "executiveCommandCenter", ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildExecutiveCommandCenterLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      <Suspense fallback={null}>
        <ExecutiveCommandCenterLayoutShell labels={labels}>{children}</ExecutiveCommandCenterLayoutShell>
      </Suspense>
    </div>
  );
}
