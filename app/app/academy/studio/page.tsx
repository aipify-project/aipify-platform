import { AcademyStudioPanel } from "@/components/academy-studio";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { buildAcademyStudioLabels } from "@/lib/academy-studio";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function AppAcademyStudioPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "academyStudio", [
    "customerCatalog",
    "dashboard",
    "academy",
  ]);
  const t = createTranslator(dict);

  return (
    <div className={AppLayoutClasses.page}>
      <AcademyStudioPanel
        surface="app"
        backHref="/app/academy"
        labels={buildAcademyStudioLabels(t, "customerApp.academyStudio")}
        locale={locale}
      />
    </div>
  );
}
