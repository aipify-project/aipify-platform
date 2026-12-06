import type { Metadata } from "next";
import AnalyticsConsentProvider from "@/components/analytics/AnalyticsConsentProvider";
import MarketingAnalyticsShell from "@/components/marketing/MarketingAnalyticsShell";
import PublicAipifyKompisMount from "@/components/marketing/PublicAipifyKompisMount";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { buildAnalyticsConsentLabels } from "@/lib/product-analytics/consent";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";

/**
 * Public sales chrome for `/`, `/sales-partner`, `/kompis-web`, `/start`,
 * `/contact/support`, `/growth-partners`, `/certified-sales-partner`, and legal pages.
 *
 * Mounts one Platform Kompis Core instance (workspace=public / public_aipify).
 * Does not fork or modify Website Kompis Public Chain loader files.
 */
export default async function KompisSalesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale } = await loadKompisWebSalesRouteContext();
  const consentDict = await getDictionary(locale, ["analyticsConsent"]);
  const consentLabels = buildAnalyticsConsentLabels(createTranslator(consentDict));

  return (
    <AnalyticsConsentProvider labels={consentLabels} privacyHref="/privacy">
      <div className="min-h-full">
        <MarketingAnalyticsShell />
        {children}
        <PublicAipifyKompisMount locale={locale} />
      </div>
    </AnalyticsConsentProvider>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    robots: { index: true, follow: true },
  };
}
