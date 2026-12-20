import { resolvePlatformKnowledgeContentKind } from "./content-kind";
import {
  enrichArticleForAdmin,
  filterKnowledgeAdminArticles,
  type KnowledgeAdminArticleView,
  type KnowledgeAdminFilters,
} from "./filters";
import { evaluatePublishReadiness } from "../publish-readiness";
import type { KnowledgeArticle } from "../types";

export const KNOWLEDGE_BULK_PAGE_SIZE = 12;
export const KNOWLEDGE_BULK_MAX_EXECUTE = 100;

export const KNOWLEDGE_BULK_ACTIONS = [
  "publish",
  "unpublish",
  "archive",
  "update_category",
] as const;

export type KnowledgeBulkAction = (typeof KNOWLEDGE_BULK_ACTIONS)[number];

export const KNOWLEDGE_BULK_SELECTION_MODES = [
  "selected",
  "page",
  "all_matching",
] as const;

export type KnowledgeBulkSelectionMode =
  (typeof KNOWLEDGE_BULK_SELECTION_MODES)[number];

export type KnowledgeBulkKind = "faq" | "article";

export type KnowledgeBulkExclusionReason =
  | "not_found"
  | "wrong_kind"
  | "outside_filter"
  | "already_published"
  | "not_approved"
  | "not_published"
  | "already_archived"
  | "empty_audiences"
  | "classification_pending"
  | "missing_visibility_purpose"
  | "merchant_program_scope_required"
  | "missing_category";

export type KnowledgeBulkItemPlan = {
  id: string;
  title: string;
  workflowStatus: string;
  eligible: boolean;
  reason: KnowledgeBulkExclusionReason | null;
};

export type KnowledgeBulkPlan = {
  kind: KnowledgeBulkKind;
  action: KnowledgeBulkAction;
  selectionMode: KnowledgeBulkSelectionMode;
  selectedCount: number;
  matchingCount: number;
  eligibleCount: number;
  excludedCount: number;
  items: KnowledgeBulkItemPlan[];
};

export function isKnowledgeBulkAction(value: unknown): value is KnowledgeBulkAction {
  return (
    typeof value === "string" &&
    (KNOWLEDGE_BULK_ACTIONS as readonly string[]).includes(value)
  );
}

export function isKnowledgeBulkSelectionMode(
  value: unknown,
): value is KnowledgeBulkSelectionMode {
  return (
    typeof value === "string" &&
    (KNOWLEDGE_BULK_SELECTION_MODES as readonly string[]).includes(value)
  );
}

function publishBlockReason(
  article: KnowledgeAdminArticleView,
): KnowledgeBulkExclusionReason | null {
  if (article.workflow_status === "published") return "already_published";
  const readiness = evaluatePublishReadiness({
    workflow_status: article.workflow_status,
    audiences: article.audiences,
    visibility_purposes: article.visibility_purposes,
    audience_classification_status: article.audience_classification_status,
    program_scope: article.program_scope,
  });
  if (readiness.canPublish) return null;
  if (readiness.blockers.includes("not_approved")) return "not_approved";
  if (readiness.blockers.includes("empty_audiences")) return "empty_audiences";
  if (readiness.blockers.includes("classification_pending")) {
    return "classification_pending";
  }
  if (readiness.blockers.includes("missing_visibility_purpose")) {
    return "missing_visibility_purpose";
  }
  if (readiness.blockers.includes("merchant_program_scope_required")) {
    return "merchant_program_scope_required";
  }
  return "not_approved";
}

function exclusionForAction(
  article: KnowledgeAdminArticleView,
  action: KnowledgeBulkAction,
  categoryKey: string | null,
): KnowledgeBulkExclusionReason | null {
  if (action === "publish") return publishBlockReason(article);
  if (action === "unpublish") {
    return article.workflow_status === "published" ? null : "not_published";
  }
  if (action === "archive") {
    return article.workflow_status === "archived" ? "already_archived" : null;
  }
  if (!categoryKey) return "missing_category";
  return article.workflow_status === "archived" ? "already_archived" : null;
}

export function resolveKnowledgeBulkMatchingArticles(input: {
  articles: readonly KnowledgeArticle[];
  kind: KnowledgeBulkKind;
  filters: KnowledgeAdminFilters;
}): KnowledgeAdminArticleView[] {
  const kindRows = input.articles
    .filter((article) => resolvePlatformKnowledgeContentKind(article) === input.kind)
    .map(enrichArticleForAdmin);
  return filterKnowledgeAdminArticles(kindRows, input.filters);
}

export function buildKnowledgeBulkPlan(input: {
  articles: readonly KnowledgeArticle[];
  kind: KnowledgeBulkKind;
  action: KnowledgeBulkAction;
  selectionMode: KnowledgeBulkSelectionMode;
  selectedIds?: readonly string[];
  page?: number;
  filters: KnowledgeAdminFilters;
  categoryKey?: string | null;
}): KnowledgeBulkPlan {
  const matching = resolveKnowledgeBulkMatchingArticles(input);
  const matchingById = new Map(matching.map((article) => [article.id, article]));
  const page = Math.max(0, Math.floor(input.page ?? 0));
  const pageIds = matching
    .slice(page * KNOWLEDGE_BULK_PAGE_SIZE, page * KNOWLEDGE_BULK_PAGE_SIZE + KNOWLEDGE_BULK_PAGE_SIZE)
    .map((article) => article.id);

  let candidateIds: string[] = [];
  if (input.selectionMode === "all_matching") {
    candidateIds = matching.map((article) => article.id);
  } else if (input.selectionMode === "page") {
    candidateIds = pageIds;
  } else {
    candidateIds = [...new Set((input.selectedIds ?? []).map((id) => id.trim()).filter(Boolean))];
  }

  const items: KnowledgeBulkItemPlan[] = candidateIds.map((id) => {
    const article = matchingById.get(id);
    if (!article) {
      const any = input.articles.find((row) => row.id === id);
      if (!any) {
        return {
          id,
          title: "",
          workflowStatus: "",
          eligible: false,
          reason: "not_found",
        };
      }
      if (resolvePlatformKnowledgeContentKind(any) !== input.kind) {
        return {
          id,
          title: any.title,
          workflowStatus: any.workflow_status,
          eligible: false,
          reason: "wrong_kind",
        };
      }
      return {
        id,
        title: any.title,
        workflowStatus: any.workflow_status,
        eligible: false,
        reason: "outside_filter",
      };
    }
    const reason = exclusionForAction(
      article,
      input.action,
      input.categoryKey?.trim() || null,
    );
    return {
      id: article.id,
      title: article.title,
      workflowStatus: article.workflow_status,
      eligible: reason == null,
      reason,
    };
  });

  const eligibleCount = items.filter((item) => item.eligible).length;
  return {
    kind: input.kind,
    action: input.action,
    selectionMode: input.selectionMode,
    selectedCount: candidateIds.length,
    matchingCount: matching.length,
    eligibleCount,
    excludedCount: items.length - eligibleCount,
    items,
  };
}

export function knowledgeBulkActionPayload(
  action: KnowledgeBulkAction,
  articleId: string,
  categoryKey?: string | null,
): Record<string, unknown> {
  if (action === "publish") {
    return { action: "publish_article", article_id: articleId };
  }
  if (action === "unpublish") {
    return {
      action: "update_workflow_status",
      article_id: articleId,
      workflow_status: "approved",
      summary: "Article unpublished to approved.",
    };
  }
  if (action === "archive") {
    return { action: "archive_article", article_id: articleId };
  }
  return {
    action: "update_article_metadata",
    article_id: articleId,
    category_key: (categoryKey || "").trim().toLowerCase(),
  };
}
