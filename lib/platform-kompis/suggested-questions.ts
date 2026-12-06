import type { PlatformKompisPageContext } from "./page-context";
import type { PlatformKompisWorkspace } from "./scope";

export type PlatformKompisSuggestedQuestion = {
  id: string;
  prompt: string;
};

type SuggestionLabels = {
  suggestionThisPage: string;
  suggestionInstallations: string;
  suggestionRoleAccess: string;
  suggestionKnowledgeDrafts: string;
  suggestionCustomers: string;
  suggestionPublicPricing: string;
  suggestionPublicStart: string;
  suggestionPublicSalesPartner: string;
  suggestionPublicInstall: string;
  suggestionPublicContact: string;
};

/**
 * Page-aware suggested questions for Platform Premium Kompis and public website.
 * Never references customer Website Kompis / Bedrift public chains.
 */
export function buildPlatformKompisSuggestedQuestions(
  pageContext: PlatformKompisPageContext,
  labels: SuggestionLabels,
  workspace: PlatformKompisWorkspace = "platform",
): PlatformKompisSuggestedQuestion[] {
  if (workspace === "public") {
    const path = pageContext.pathname.toLowerCase();
    const publicBase: PlatformKompisSuggestedQuestion[] = [
      { id: "pricing", prompt: labels.suggestionPublicPricing },
      { id: "start", prompt: labels.suggestionPublicStart },
      { id: "install", prompt: labels.suggestionPublicInstall },
      { id: "contact", prompt: labels.suggestionPublicContact },
    ];
    if (path.includes("sales-partner") || path.includes("growth-partner")) {
      return [
        { id: "sales-partner", prompt: labels.suggestionPublicSalesPartner },
        ...publicBase,
      ].slice(0, 4);
    }
    return publicBase.slice(0, 4);
  }

  const pageId = pageContext.pageId.toLowerCase();
  const path = pageContext.pathname.toLowerCase();

  const base: PlatformKompisSuggestedQuestion[] = [
    { id: "page", prompt: labels.suggestionThisPage },
    { id: "install", prompt: labels.suggestionInstallations },
    { id: "roles", prompt: labels.suggestionRoleAccess },
  ];

  if (
    pageId.includes("knowledge") ||
    path.includes("/platform/knowledge") ||
    path.includes("kompis")
  ) {
    return [
      { id: "knowledge", prompt: labels.suggestionKnowledgeDrafts },
      ...base,
    ].slice(0, 4);
  }

  if (pageId.includes("customer") || path.includes("/platform/customers")) {
    return [
      { id: "customers", prompt: labels.suggestionCustomers },
      ...base,
    ].slice(0, 4);
  }

  return base;
}
