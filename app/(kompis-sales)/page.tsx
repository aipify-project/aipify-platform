import type { Metadata } from "next";
import PublicPlatformHome from "@/components/marketing/public-platform/PublicPlatformHome";
import { loadPublicPlatformRouteContext } from "@/lib/marketing/public-platform/route-context";

/**
 * Public root `/` — Aipify product platform home.
 * Buddy Web product landing remains at `/kompis-web`.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { labels, locale } = await loadPublicPlatformRouteContext();
  return {
    title: labels.home.title,
    description: labels.home.subtitle,
    alternates: { canonical: "https://aipify.ai/" },
    openGraph: {
      title: labels.home.title,
      description: labels.home.subtitle,
      url: "https://aipify.ai/",
      siteName: "Aipify",
      locale,
      type: "website",
    },
  };
}

export default async function PublicPlatformRootPage() {
  const { locale, labels, appName } = await loadPublicPlatformRouteContext();
  return <PublicPlatformHome labels={labels} locale={locale} appName={appName} />;
}
