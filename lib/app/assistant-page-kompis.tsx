import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export async function wrapAssistantPageWithKompis(title: string, children: ReactNode) {
  const locale = await getLocale();
  const t = createTranslator(
    await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]),
  );
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
      {children}
    </div>
  );
}
