import type { Metadata } from "next";
import GrowthPartnersPageContent from "@/components/marketing/GrowthPartnersPageContent";
import type { GrowthPartnersPageLabels } from "@/components/marketing/growth-partners/types";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { getKompisWebSalesPlanTruth } from "@/lib/marketing/kompis-web-sales/plans-from-catalog";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { getSection } from "@/lib/marketing/parse-marketing";
import { buildHumanVerificationLabels } from "@/lib/system-notice/labels";

const GROWTH_PARTNERS_CANONICAL = "https://aipify.ai/growth-partners";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing"]);
  const marketing = (dict.marketing ?? {}) as Record<string, unknown>;
  const redesign = getSection<{ meta?: { title?: string; description?: string } }>(
    marketing,
    "growthPartnersPageRedesign",
  );
  const legacy = getSection<{ meta?: { title?: string; description?: string } }>(
    marketing,
    "growthPartners",
  );
  const meta = redesign.meta ?? legacy.meta;
  return {
    title: meta?.title,
    description: meta?.description,
    robots: { index: true, follow: true },
    alternates: { canonical: GROWTH_PARTNERS_CANONICAL },
  };
}

/**
 * Aipify Seller Program public recruitment + existing Growth Partners application form.
 * Distinct from the paid Sales Partner product module.
 */
export default async function GrowthPartnersPage() {
  const { labels: salesLabels, appName, locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing", "common"]);
  const t = createTranslator(dict);
  const marketing = (dict.marketing ?? {}) as Record<string, unknown>;
  const section = getSection<GrowthPartnersPageLabels>(marketing, "growthPartnersPageRedesign");

  return (
    <KompisWebSalesChrome
      labels={salesLabels}
      appName={appName}
      locale={locale}
      showTitle={false}
      mainClassName="kompis-web-sales-shell w-full pb-10 pt-6"
      showFinalPromo={false}
    >
      <GrowthPartnersPageContent
        labels={section}
        verificationLabels={buildHumanVerificationLabels(t)}
        locale={locale}
        currency={getKompisWebSalesPlanTruth().paidCurrency}
      />
    </KompisWebSalesChrome>
  );
}
