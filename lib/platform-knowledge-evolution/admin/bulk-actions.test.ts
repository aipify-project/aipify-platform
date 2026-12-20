import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_KNOWLEDGE_ADMIN_FILTERS } from "./filters";
import { buildKnowledgeBulkPlan } from "./bulk-actions";
import type { KnowledgeArticle } from "../types";

function article(partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "title" | "slug">): KnowledgeArticle {
  return {
    source: "faq_update",
    workflow_status: "approved",
    health_status: "healthy",
    health_score: 80,
    usage_frequency: 0,
    helpfulness_rating: 0,
    resolution_effectiveness: 0,
    freshness_score: 0,
    feedback_sentiment: 0,
    owner: "aipify_internal",
    summary: "Answer",
    localizations: [],
    created_at: "2026-12-20T00:00:00.000Z",
    updated_at: "2026-12-20T00:00:00.000Z",
    published_at: null,
    audiences: ["platform_admin"],
    visibility_purposes: ["faq_display", "kompis_retrieval"],
    audience_classification_status: "classified",
    locale: "no",
    ...partial,
  };
}

test("bulk publish keeps only approved FAQ in the current filter", () => {
  const plan = buildKnowledgeBulkPlan({
    articles: [
      article({ id: "faq-1", title: "Ready", slug: "pkcsv-faq-ready-no" }),
      article({
        id: "faq-2",
        title: "Draft",
        slug: "pkcsv-faq-draft-no",
        workflow_status: "draft",
      }),
      article({
        id: "art-1",
        title: "Article",
        slug: "pkcsv-article-one-no",
        source: "internal_documentation",
      }),
    ],
    kind: "faq",
    action: "publish",
    selectionMode: "all_matching",
    filters: EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  });

  assert.equal(plan.matchingCount, 2);
  assert.equal(plan.eligibleCount, 1);
  assert.equal(plan.items.find((item) => item.id === "faq-1")?.eligible, true);
  assert.equal(plan.items.find((item) => item.id === "faq-2")?.reason, "not_approved");
  assert.equal(plan.items.some((item) => item.id === "art-1"), false);
});

test("selected IDs outside the current filter are excluded, not executed", () => {
  const plan = buildKnowledgeBulkPlan({
    articles: [
      article({ id: "faq-1", title: "Ready", slug: "pkcsv-faq-ready-no", category_key: "support" }),
      article({ id: "faq-2", title: "Other", slug: "pkcsv-faq-other-no", category_key: "billing" }),
    ],
    kind: "faq",
    action: "publish",
    selectionMode: "selected",
    selectedIds: ["faq-1", "faq-2"],
    filters: { ...EMPTY_KNOWLEDGE_ADMIN_FILTERS, categoryKey: "support" },
  });

  assert.equal(plan.eligibleCount, 1);
  assert.equal(plan.items.find((item) => item.id === "faq-2")?.reason, "outside_filter");
});
