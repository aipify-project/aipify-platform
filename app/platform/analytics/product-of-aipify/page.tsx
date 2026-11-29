import { ProductOfAipifyAnalyticsPanel } from "@/components/platform/ProductOfAipifyAnalyticsPanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export default async function PlatformProductOfAipifyAnalyticsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  const labels = {
    title: t("platform.productOfAipifyAnalytics.title"),
    subtitle: t("platform.productOfAipifyAnalytics.subtitle"),
    unavailableTitle: t("platform.productOfAipifyAnalytics.unavailableTitle"),
    unavailableBody: t("platform.productOfAipifyAnalytics.unavailableBody"),
    scannersNote: t("platform.productOfAipifyAnalytics.scannersNote"),
    coverageTitle: t("platform.productOfAipifyAnalytics.coverageTitle"),
    wired: t("platform.productOfAipifyAnalytics.wired"),
    partial: t("platform.productOfAipifyAnalytics.partial"),
    notVerified: t("platform.productOfAipifyAnalytics.notVerified"),
    frozen: t("platform.productOfAipifyAnalytics.frozen"),
    retry: t("platform.productOfAipifyAnalytics.retry"),
  };

  return (
    <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-4`}>
      <ProductOfAipifyAnalyticsPanel labels={labels} />
    </div>
  );
}
