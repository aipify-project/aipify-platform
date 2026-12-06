import type { Metadata } from "next";
import HowAipifyWorksPageContent from "@/components/marketing/HowAipifyWorksPageContent";
import { getMarketingContext } from "@/lib/marketing/get-marketing-context";
import { parseHomepageRedesign } from "@/lib/marketing/parse-homepage";
import { getSection, parseGetStartedPageLabels, parseStringList } from "@/lib/marketing/parse-marketing";
import { buildBreadcrumbListJsonLd } from "@/lib/seo/public-discovery";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing } = await getMarketingContext();
  const meta = getSection<{ title?: string; description?: string }>(
    marketing,
    "publicPages.howAipifyWorks.meta"
  );
  return {
    title: meta.title ?? "How Aipify Works",
    description: meta.description,
    robots: { index: true, follow: true },
    alternates: { canonical: "https://aipify.ai/how-aipify-works" },
    openGraph: {
      title: meta.title ?? "How Aipify Works",
      description: meta.description,
      url: "https://aipify.ai/how-aipify-works",
      siteName: "Aipify",
      type: "website",
    },
  };
}

export default async function HowAipifyWorksPage() {
  const { marketing } = await getMarketingContext();
  const content = parseHomepageRedesign(marketing);
  const labels = getSection<Parameters<typeof HowAipifyWorksPageContent>[0]["labels"]>(
    marketing,
    "publicPages.howAipifyWorks"
  );
  const getStarted = parseGetStartedPageLabels(marketing);

  const breadcrumbJsonLd = buildBreadcrumbListJsonLd([
    { name: labels.breadcrumbs?.home ?? "Home", path: "/" },
    { name: labels.breadcrumbs?.howItWorks ?? "How Aipify Works", path: "/how-aipify-works" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <HowAipifyWorksPageContent
        labels={labels}
        simpleFlow={content.simpleFlow}
        getStarted={getStarted}
        differentiationThemes={parseStringList(marketing, "differentiationStrip", "themes")}
      />
    </>
  );
}
