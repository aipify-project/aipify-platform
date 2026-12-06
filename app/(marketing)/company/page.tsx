import type { Metadata } from "next";
import DigitalHeadquartersPageContent from "@/components/marketing/DigitalHeadquartersPageContent";
import { parseDigitalHeadquartersPageLabels } from "@/lib/marketing/governance/labels";
import { getMarketingContext } from "@/lib/marketing/get-marketing-context";
import { parseCtaBandLabels } from "@/lib/marketing/parse-marketing";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing } = await getMarketingContext();
  const page = parseDigitalHeadquartersPageLabels(marketing, "company");
  return {
    title: page.meta.title,
    description: page.meta.description,
    robots: { index: true, follow: true },
    alternates: { canonical: "https://aipify.ai/company" },
    openGraph: {
      title: page.meta.title,
      description: page.meta.description,
      url: "https://aipify.ai/company",
      siteName: "Aipify",
      type: "website",
    },
  };
}

export default async function CompanyPage() {
  const { marketing } = await getMarketingContext();
  const page = parseDigitalHeadquartersPageLabels(marketing, "company");
  const ctaBand = parseCtaBandLabels(marketing);

  return (
    <DigitalHeadquartersPageContent
      title={page.title}
      subtitle={page.subtitle}
      intro={page.intro}
      sections={page.sections}
      ctaPrimary={page.ctaPrimary}
      ctaSecondary={page.ctaSecondary}
      ctaHref={page.ctaHref}
      ctaSecondaryHref={page.ctaSecondaryHref}
      ctaBand={ctaBand}
      variant={page.variant}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Company" },
      ]}
    />
  );
}
