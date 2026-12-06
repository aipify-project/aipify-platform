import type { Metadata } from "next";
import {
  EnterpriseConfidenceStrip,
  EnterpriseTrustSection,
  HumanApprovalModelSection,
  HumanOversightSection,
  MarketingCtaBand,
  MarketingDifferentiationStrip,
  MarketingPageHeader,
  PlatformDifferentiationSection,
} from "@/components/marketing";
import { getMarketingContext } from "@/lib/marketing/get-marketing-context";
import {
  getSection,
  parseConfidenceItems,
  parseCtaBandLabels,
  parseDifferentiationItems,
  parseOversightLadder,
  parseStringList,
  parseTrustPoints,
} from "@/lib/marketing/parse-marketing";

export async function generateMetadata(): Promise<Metadata> {
  const { marketing } = await getMarketingContext();
  const meta = getSection<{ securityTitle?: string; securityDescription?: string }>(marketing, "meta");
  return {
    title: meta.securityTitle,
    description: meta.securityDescription,
    robots: { index: true, follow: true },
    alternates: { canonical: "https://aipify.ai/security" },
    openGraph: {
      title: meta.securityTitle,
      description: meta.securityDescription,
      url: "https://aipify.ai/security",
      siteName: "Aipify",
      type: "website",
    },
  };
}

export default async function SecurityPage() {
  const { marketing } = await getMarketingContext();
  const securityPage = getSection<Record<string, string>>(marketing, "securityPage");
  const enterpriseTrust = getSection<Record<string, string>>(marketing, "enterpriseTrust");
  const humanOversight = getSection<Record<string, string>>(marketing, "humanOversight");
  const platformAuthority = getSection<Record<string, string>>(marketing, "platformAuthority");
  const ctaBand = parseCtaBandLabels(marketing);

  return (
    <>
      <MarketingPageHeader title={securityPage.title ?? ""} subtitle={securityPage.subtitle} />
      <MarketingDifferentiationStrip themes={parseStringList(marketing, "differentiationStrip", "themes")} />
      <EnterpriseConfidenceStrip
        title={platformAuthority.confidenceTitle ?? ""}
        subtitle={platformAuthority.confidenceSubtitle}
        items={parseConfidenceItems(marketing).map(({ name, description }) => ({
          title: name,
          description,
        }))}
      />
      <EnterpriseTrustSection
        title={enterpriseTrust.title ?? ""}
        subtitle={enterpriseTrust.subtitle ?? ""}
        points={parseTrustPoints(marketing)}
      />
      <HumanOversightSection
        title={humanOversight.title ?? ""}
        subtitle={humanOversight.subtitle ?? ""}
        ladder={parseOversightLadder(marketing)}
      />
      <HumanApprovalModelSection
        title={getSection<{ title?: string }>(marketing, "humanApprovalModel").title ?? ""}
        statements={parseStringList(marketing, "humanApprovalModel", "statements")}
      />
      <PlatformDifferentiationSection
        title={platformAuthority.differentiationTitle ?? ""}
        items={parseDifferentiationItems(marketing)}
      />
      <MarketingCtaBand {...ctaBand} />
    </>
  );
}
