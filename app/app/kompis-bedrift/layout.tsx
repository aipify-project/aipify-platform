import type { ReactNode } from "react";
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

  return (
    <>
      <div className={`${AppLayoutClasses.pageWidth} pt-2`}>
        <KompisBedriftSubnav labels={labels} />
      </div>
      {children}
    </>
  );
}
