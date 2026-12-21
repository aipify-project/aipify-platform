import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { buildSkillsMarketplaceLabels } from "@/lib/skills-marketplace";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function AppSkillsLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["marketplace", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildSkillsMarketplaceLabels(t, "customerApp");
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div>
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
      {children}
    </div>
  );
}
