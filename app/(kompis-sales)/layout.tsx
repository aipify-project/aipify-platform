import type { Metadata } from "next";
import AnalyticsConsentProvider from "@/components/analytics/AnalyticsConsentProvider";
import MarketingAnalyticsShell from "@/components/marketing/MarketingAnalyticsShell";
import WebsiteCompanionAssistant from "@/components/marketing/WebsiteCompanionAssistant";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { buildAnalyticsConsentLabels } from "@/lib/product-analytics/consent";
import { parseWebsiteCompanionLabels } from "@/lib/marketing/governance/labels";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";

/**
 * Public sales chrome for `/`, `/sales-partner`, `/kompis-web`, `/start`,
 * `/contact/support`, `/growth-partners`, `/certified-sales-partner`, and legal pages.
 *
 * Root cause (owner QA 2026-12-05): this layout previously omitted the shared
 * WebsiteCompanionAssistant mount used by the marketing shell — only a decorative
 * hero mascot appeared on Buddy Web. Restore one Companion instance per page here.
 * Does not fork or modify Website Kompis Public Chain loader files.
 */
export default async function KompisSalesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale } = await loadKompisWebSalesRouteContext();
  const consentDict = await getDictionary(locale, ["analyticsConsent"]);
  const consentLabels = buildAnalyticsConsentLabels(createTranslator(consentDict));
  const marketingDict = await getDictionary(locale, ["marketing"]);
  const companion = parseWebsiteCompanionLabels(
    (marketingDict.marketing ?? {}) as Record<string, unknown>,
  );

  return (
    <AnalyticsConsentProvider labels={consentLabels} privacyHref="/privacy">
      <div className="min-h-full">
        <MarketingAnalyticsShell />
        {children}
        <WebsiteCompanionAssistant {...companion} locale={locale} />
      </div>
    </AnalyticsConsentProvider>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    robots: { index: true, follow: true },
  };
}
