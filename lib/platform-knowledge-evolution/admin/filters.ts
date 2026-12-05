import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { KnowledgeArticle } from "../types";
import type { WorkflowStatus } from "../constants";
import { parseKnowledgeIdentityFromSlug } from "./knowledge-identity";

export type KnowledgeAdminFilters = {
  locale: string | "all";
  categoryKey: string | "all";
  subcategoryKey: string | "all";
  productKey: string | "all";
  panelKey: string | "all";
  audience: PlatformKompisAudience | "all";
  workflowStatus: WorkflowStatus | "all";
  query: string;
};

export const EMPTY_KNOWLEDGE_ADMIN_FILTERS: KnowledgeAdminFilters = {
  locale: "all",
  categoryKey: "all",
  subcategoryKey: "all",
  productKey: "all",
  panelKey: "all",
  audience: "all",
  workflowStatus: "all",
  query: "",
};

/** Article metadata extensions carried client-side until Core columns land. */
export type KnowledgeAdminArticleView = KnowledgeArticle & {
  externalId?: string;
  categoryKey?: string;
  subcategoryKey?: string;
  productRefs?: string[];
  panelRefs?: string[];
  audiences?: PlatformKompisAudience[];
  ownershipScope?: "aipify_internal";
};

export function enrichArticleForAdmin(article: KnowledgeArticle): KnowledgeAdminArticleView {
  const identity = parseKnowledgeIdentityFromSlug(article.slug);
  return {
    ...article,
    externalId: identity?.externalId,
    ownershipScope: "aipify_internal",
    categoryKey: article.source === "internal_documentation" ? "general" : "support",
    productRefs: [],
    panelRefs: [],
    audiences: [],
  };
}

export function filterKnowledgeAdminArticles(
  articles: readonly KnowledgeAdminArticleView[],
  filters: KnowledgeAdminFilters,
): KnowledgeAdminArticleView[] {
  const q = filters.query.trim().toLowerCase();
  return articles.filter((article) => {
    if (filters.workflowStatus !== "all" && article.workflow_status !== filters.workflowStatus) {
      return false;
    }
    if (filters.categoryKey !== "all" && (article.categoryKey ?? "") !== filters.categoryKey) {
      return false;
    }
    if (
      filters.subcategoryKey !== "all" &&
      (article.subcategoryKey ?? "") !== filters.subcategoryKey
    ) {
      return false;
    }
    if (filters.productKey !== "all") {
      if (!(article.productRefs ?? []).includes(filters.productKey)) return false;
    }
    if (filters.panelKey !== "all") {
      if (!(article.panelRefs ?? []).includes(filters.panelKey)) return false;
    }
    if (filters.audience !== "all") {
      if (!(article.audiences ?? []).includes(filters.audience)) return false;
    }
    if (filters.locale !== "all") {
      const identity = parseKnowledgeIdentityFromSlug(article.slug);
      const locales = new Set<string>();
      if (identity?.locale) locales.add(identity.locale);
      for (const loc of article.localizations) locales.add(loc.locale);
      if (!locales.has(filters.locale)) return false;
    }
    if (!q) return true;
    return (
      article.title.toLowerCase().includes(q) ||
      article.summary.toLowerCase().includes(q) ||
      article.slug.toLowerCase().includes(q) ||
      (article.externalId ?? "").toLowerCase().includes(q)
    );
  });
}
