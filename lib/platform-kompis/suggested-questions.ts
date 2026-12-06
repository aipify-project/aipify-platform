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
  suggestionAppWhatCanIDo: string;
  suggestionAppProducts: string;
  suggestionAppGetStarted: string;
  suggestionAppInvoices: string;
  suggestionAppSupport: string;
  suggestionAppBilling: string;
  suggestionAppTeam: string;
  suggestionAppSalesPartner: string;
  suggestionPlatformSellers: string;
  suggestionPlatformOperations: string;
};

/**
 * Page-aware suggested questions for Platform Premium Kompis, APP Kompis, and public website.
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

  if (workspace === "app") {
    return buildAppSuggestedQuestions(pageContext, labels);
  }

  const pageId = pageContext.pageId.toLowerCase();
  const path = pageContext.pathname.toLowerCase();

  const base: PlatformKompisSuggestedQuestion[] = [
    { id: "page", prompt: labels.suggestionThisPage },
    { id: "install", prompt: labels.suggestionInstallations },
    { id: "roles", prompt: labels.suggestionRoleAccess },
  ];

  if (
    pageId.includes("seller") ||
    path.includes("/platform/sellers") ||
    path.includes("sales-partner")
  ) {
    return [
      { id: "sellers", prompt: labels.suggestionPlatformSellers },
      { id: "customers", prompt: labels.suggestionCustomers },
      ...base,
    ].slice(0, 5);
  }

  if (
    pageId.includes("operation") ||
    pageId.includes("health") ||
    path.includes("/platform/operations") ||
    path.includes("/platform/health")
  ) {
    return [
      { id: "operations", prompt: labels.suggestionPlatformOperations },
      ...base,
    ].slice(0, 4);
  }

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

function buildAppSuggestedQuestions(
  pageContext: PlatformKompisPageContext,
  labels: SuggestionLabels,
): PlatformKompisSuggestedQuestion[] {
  const path = pageContext.pathname.toLowerCase();
  const pageId = pageContext.pageId.toLowerCase();

  const general: PlatformKompisSuggestedQuestion[] = [
    { id: "what", prompt: labels.suggestionAppWhatCanIDo },
    { id: "products", prompt: labels.suggestionAppProducts },
    { id: "start", prompt: labels.suggestionAppGetStarted },
    { id: "invoices", prompt: labels.suggestionAppInvoices },
    { id: "support", prompt: labels.suggestionAppSupport },
  ];

  if (path.includes("/billing") || path.includes("/settings/billing") || pageId.includes("billing")) {
    return [
      { id: "billing", prompt: labels.suggestionAppBilling },
      { id: "invoices", prompt: labels.suggestionAppInvoices },
      { id: "support", prompt: labels.suggestionAppSupport },
      { id: "products", prompt: labels.suggestionAppProducts },
    ];
  }

  if (path.includes("/team") || pageId.includes("team")) {
    return [
      { id: "team", prompt: labels.suggestionAppTeam },
      { id: "what", prompt: labels.suggestionAppWhatCanIDo },
      { id: "support", prompt: labels.suggestionAppSupport },
      { id: "start", prompt: labels.suggestionAppGetStarted },
    ];
  }

  if (path.includes("/sales-partner") || path.includes("/growth-partner") || pageId.includes("sales")) {
    return [
      { id: "sales", prompt: labels.suggestionAppSalesPartner },
      { id: "what", prompt: labels.suggestionAppWhatCanIDo },
      { id: "support", prompt: labels.suggestionAppSupport },
      { id: "products", prompt: labels.suggestionAppProducts },
    ];
  }

  return general.slice(0, 5);
}
