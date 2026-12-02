import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function ExploreLoading() {
  const locale = await getLocale();
  const dictionary = await getDictionary(locale, ["common"]);
  const t = createTranslator(dictionary);
  return (
    <div className={`${AppLayoutClasses.pageWidth} my-8 space-y-4`} aria-busy="true">
      <AipifyLoader centered accessibilityLabel={t("common.loadingState.loading")} />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-56 rounded-xl border border-aipify-border bg-aipify-surface-muted motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}
