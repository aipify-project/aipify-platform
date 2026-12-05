import type { PlatformKompisPageContext } from "./page-context";

export type PlatformKompisSuggestedQuestion = {
  id: string;
  prompt: string;
};

/**
 * Page-aware suggested questions for Platform Premium Kompis only.
 * Prompts are English operational templates; UI may localize wrappers separately.
 * Never references customer Website Kompis / Bedrift public chains.
 */
export function buildPlatformKompisSuggestedQuestions(
  pageContext: PlatformKompisPageContext,
  labels: {
    suggestionThisPage: string;
    suggestionInstallations: string;
    suggestionRoleAccess: string;
    suggestionKnowledgeDrafts: string;
    suggestionCustomers: string;
  },
): PlatformKompisSuggestedQuestion[] {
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
