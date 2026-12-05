import type { Metadata } from "next";
import SalesPartnerLandingPage from "@/components/marketing/public-platform/SalesPartnerLandingPage";
import { loadPublicPlatformRouteContext } from "@/lib/marketing/public-platform/route-context";

export async function generateMetadata(): Promise<Metadata> {
  const { labels, locale } = await loadPublicPlatformRouteContext();
  return {
    title: `${labels.salesPartner.eyebrow} · ${labels.salesPartner.title}`,
    description: labels.salesPartner.subtitle,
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
  const { locale, labels, appName } = await loadPublicPlatformRouteContext();
  return <SalesPartnerLandingPage labels={labels} locale={locale} appName={appName} />;
}
