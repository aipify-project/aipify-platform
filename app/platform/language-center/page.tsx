import { PlatformLanguageCenterPanel } from "@/components/platform/language-center/PlatformLanguageCenterPanel";
import { buildLanguageCenterLabels } from "@/lib/global-language-center/labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformLanguageCenterPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformLanguageCenterPanel
      locale={locale}
      labels={buildLanguageCenterLabels(t)}
    />
  );
}
