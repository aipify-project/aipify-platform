import type { ReactNode } from "react";
import { AipifyRentalNav } from "@/components/app/aipify-rental";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { buildAipifyRentalLabels } from "@/lib/aipify-rental-engine/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function RentalLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "aipifyRental");
  const t = createTranslator(dict);
  const labels = buildAipifyRentalLabels(t);

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <AipifyRentalNav labels={labels.sections} />
      {children}
    </div>
  );
}
