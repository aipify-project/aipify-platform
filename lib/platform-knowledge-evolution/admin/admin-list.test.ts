import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_KNOWLEDGE_ADMIN_FILTERS } from "./filters";
import {
  buildKnowledgeAdminListPage,
  normalizeKnowledgeAdminListPayload,
  parseKnowledgeAdminListRequest,
} from "./admin-list";
import type { KnowledgeArticle } from "../types";

function article(
  partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "title" | "slug">,
): KnowledgeArticle {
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
    locale: "no",
    ...partial,
  };
}

test("admin list returns one page and matching ids without mixing articles into FAQ", () => {
  const request = parseKnowledgeAdminListRequest({
    kind: "faq",
    page: 0,
    page_size: 2,
    filters: EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  });
  assert.ok(request);
  const page = buildKnowledgeAdminListPage({
    request: request!,
    articles: [
      article({ id: "faq-1", title: "One", slug: "pkcsv-faq-one-no" }),
      article({ id: "faq-2", title: "Two", slug: "pkcsv-faq-two-no" }),
      article({ id: "faq-3", title: "Three", slug: "pkcsv-faq-three-no" }),
      article({
        id: "art-1",
        title: "Article",
        slug: "pkcsv-article-one-no",
        source: "internal_documentation",
      }),
    ],
  });

  assert.equal(page.kindCount, 3);
  assert.equal(page.matchingCount, 3);
  assert.deepEqual(
    page.articles.map((row) => row.id),
    ["faq-1", "faq-2"],
  );
  assert.deepEqual(page.matchingIds, ["faq-1", "faq-2", "faq-3"]);
});

test("ids-only list keeps matching ids and omits article bodies", () => {
  const request = parseKnowledgeAdminListRequest({
    kind: "faq",
    ids_only: true,
    filters: { ...EMPTY_KNOWLEDGE_ADMIN_FILTERS, query: "two" },
  });
  const page = buildKnowledgeAdminListPage({
    request: request!,
    articles: [
      article({ id: "faq-1", title: "One", slug: "pkcsv-faq-one-no" }),
      article({ id: "faq-2", title: "Two", slug: "pkcsv-faq-two-no" }),
    ],
  });
  assert.equal(page.articles.length, 0);
  assert.deepEqual(page.matchingIds, ["faq-2"]);
});

test("core list payload is normalized to admin article views and locale options", () => {
  const page = normalizeKnowledgeAdminListPayload({
    articles: [
      article({ id: "faq-1", title: "One", slug: "pkcsv-faq-one-no" }),
    ],
    matchingIds: ["faq-1"],
    matchingCount: 1,
    kindCount: 1,
    page: 0,
    pageSize: 12,
    localeCounts: { no: 1 },
    categoryCounts: { __unassigned__: 1 },
    completeness: [],
  });
  assert.ok(page);
  assert.equal(page?.articles[0]?.id, "faq-1");
  assert.equal(page?.matchingCount, 1);
  assert.ok((page?.localeOptions.length ?? 0) > 0);
  assert.equal(page?.categoryCounts.__unassigned__, 1);
});
