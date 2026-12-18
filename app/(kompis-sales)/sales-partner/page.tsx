import type { Metadata } from "next";
import SalesPartnerLandingPage from "@/components/marketing/public-platform/SalesPartnerLandingPage";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { loadPublicPlatformRouteContext } from "@/lib/marketing/public-platform/route-context";

export async function generateMetadata(): Promise<Metadata> {
  const { labels, locale } = await loadPublicPlatformRouteContext();
  return {
    title: labels.salesPartner.seoTitle || `${labels.salesPartner.eyebrow} · ${labels.salesPartner.title}`,
    description: labels.salesPartner.seoDescription || labels.salesPartner.subtitle,
    alternates: { canonical: "https://aipify.ai/sales-partner" },
    openGraph: {
      title: labels.salesPartner.title,
      description: labels.salesPartner.subtitle,
      url: "https://aipify.ai/sales-partner",
      siteName: "Aipify",
      locale,
      type: "website",
    },
  };
}

export default async function PublicSalesPartnerPage() {
  const [{ locale, labels, appName }, chrome] = await Promise.all([
    loadPublicPlatformRouteContext(),
    loadKompisWebSalesRouteContext(),
  ]);

  return (
    <SalesPartnerLandingPage
      chromeLabels={chrome.labels}
      labels={labels}
      locale={locale}
      appName={appName}
    />
  );
}
