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
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { SELLER_PANEL_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";
import { resolveSellerOnboardingContinueHref } from "@/lib/growth-partner-signup/submit-auth";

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
  const supabase = await createClient();
  const sellerUser = await resolveGrowthPartnerSignupUser(supabase);
  if (sellerUser) {
    const existingSeller = await tryLoadPublicSellerCanonicalProfile(sellerUser.id);
    if (!existingSeller.ok || existingSeller.profile) {
      const host = (await headers()).get("host");
      redirect(resolveSellerOnboardingContinueHref(SELLER_PANEL_ROUTE, host, locale));
    }
  }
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
