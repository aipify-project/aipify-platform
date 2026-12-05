import {
  isPlatformKompisAudience,
  type PlatformKompisAudience,
} from "@/lib/platform-kompis/audiences";
import type { KnowledgeArticle } from "../types";
import type { WorkflowStatus } from "../constants";
import { resolveArticleVariantLocale } from "./article-locale";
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

export type KnowledgeAdminArticleView = KnowledgeArticle & {
  externalId?: string;
  variantLocale?: string | null;
  categoryKey?: string | null;
  subcategoryKey?: string | null;
  productRefs?: string[];
  panelRefs?: string[];
  audiences?: PlatformKompisAudience[];
  actionKeys?: string[];
  ownershipScope?: "aipify_internal" | "unknown";
  categoryUnassigned?: boolean;
};

function parseAudiences(values: readonly string[] | undefined): PlatformKompisAudience[] {
  if (!values?.length) return [];
  return values.filter(isPlatformKompisAudience);
}

/**
 * Project Core + slug identity into admin view.
 * Never invent General/Alle or default audiences when metadata is absent.
 */
export function enrichArticleForAdmin(article: KnowledgeArticle): KnowledgeAdminArticleView {
  const identity = parseKnowledgeIdentityFromSlug(article.slug);
  const externalId = (article.external_id || identity?.externalId || "").trim() || undefined;
  const variantLocale = resolveArticleVariantLocale(article);
  const categoryKey = article.category_key?.trim().toLowerCase() || null;
  const subcategoryKey = article.subcategory_key?.trim().toLowerCase() || null;
  const audiences = parseAudiences(article.audiences);
  const ownership =
    article.ownership_scope === "aipify_internal" ||
    article.owner === "aipify_internal" ||
    article.owner === "aipify_internal_csv_import"
      ? "aipify_internal"
      : "unknown";

  return {
    ...article,
    externalId,
    variantLocale,
    ownershipScope: ownership,
    categoryKey,
    subcategoryKey,
    categoryUnassigned: !categoryKey,
    productRefs: [...(article.product_refs ?? [])],
    panelRefs: [...(article.panel_refs ?? [])],
    audiences,
    actionKeys: [...(article.action_keys ?? [])],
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
    if (filters.categoryKey !== "all") {
      if ((article.categoryKey ?? "") !== filters.categoryKey) return false;
    }
    if (filters.subcategoryKey !== "all") {
      if ((article.subcategoryKey ?? "") !== filters.subcategoryKey) return false;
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
      // Actual stored/slug variant only — never pending localization fallbacks.
      if ((article.variantLocale ?? "") !== filters.locale) return false;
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

/** Clear editor selection when the active row is excluded by filters. */
export function shouldClearEditorSelection(
  editorArticleId: string | null | undefined,
  filtered: readonly KnowledgeAdminArticleView[],
): boolean {
  if (!editorArticleId) return false;
  return !filtered.some((article) => article.id === editorArticleId);
}
