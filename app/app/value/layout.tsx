import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function ValueLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["dashboard", "portalStructure"]);
  const t = createTranslator(dict);
  const title = t("customerApp.enterpriseValueRealizationRoiEngine.title");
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
