import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getDesktopCompanionPageLabels } from "@/lib/desktop-companion-foundation/page-labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function DesktopCompanionLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const labels = await getDesktopCompanionPageLabels();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const title = labels.title;
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div>
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
      {children}
    </div>
  );
}
