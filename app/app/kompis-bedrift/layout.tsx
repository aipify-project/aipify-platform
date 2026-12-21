import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { KompisBedriftSubnav } from "@/components/app/kompis-bedrift/KompisBedriftSubnav";
import { buildKompisBedriftSubnavLabels } from "@/lib/app-portal/hubs/kompis-bedrift-subnav-labels";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function KompisBedriftLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildKompisBedriftSubnavLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const title = t("customerApp.portalStructure.navGroups.kompisBedrift");

  return (
    <>
      <div className={`${AppLayoutClasses.pageWidth} flex items-center justify-between gap-4 pt-2`}>
        <KompisBedriftSubnav labels={labels} />
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
      {children}
    </>
  );
}
