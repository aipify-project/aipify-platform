import assert from "node:assert/strict";
import test from "node:test";
import { buildKnowledgeCsvExport } from "./export";
import { detectWrongKnowledgeCsvContentType } from "./plan";
import type { KnowledgeArticle } from "../types";

function article(
  partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "slug" | "title">,
): KnowledgeArticle {
  return {
    source: "internal_documentation",
    workflow_status: "draft",
    health_status: "healthy",
    health_score: 80,
    usage_frequency: 0,
    helpfulness_rating: 0,
    resolution_effectiveness: 0,
    freshness_score: 80,
    feedback_sentiment: 0,
    owner: "aipify_internal",
    summary: "Body line\nwith newline",
    localizations: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    published_at: null,
    locale: "no",
    external_id: "demo-article-001",
    category_key: "academy",
    subcategory_key: "",
    ownership_scope: "aipify_internal",
    audiences: ["platform_admin"],
    product_refs: [],
    panel_refs: [],
    canonical_url: "/platform/knowledge",
    source_ref: "owner",
    action_keys: [],
    ...partial,
  };
}

test("export Norwegian articles preserves metadata and multiline body", () => {
  const exported = buildKnowledgeCsvExport(
    [
      article({
        id: "1",
        slug: "pkcsv-article-demo-article-001-no",
        title: 'Title, with "quotes"',
        summary: "Line1\nLine2",
        external_id: "demo-article-001",
        locale: "no",
      }),
      article({
        id: "2",
        slug: "pkcsv-faq-should-skip-no",
        title: "FAQ",
        source: "faq_update",
        external_id: "demo-faq-001",
      }),
    ],
    { kind: "article", locale: "no", scope: "all_matching" },
  );
  assert.equal(exported.rowCount, 1);
  assert.match(exported.csv, /demo-article-001/);
  assert.match(exported.csv, /workflow_status/);
  assert.match(exported.csv, /Line1/);
  assert.doesNotMatch(exported.csv, /demo-faq-001/);
  assert.match(exported.fileName, /article-no-/);
});

test("wrong content type detection rejects FAQ headers on article import", () => {
  assert.equal(
    detectWrongKnowledgeCsvContentType("article", [
      "external_id",
      "locale",
      "audience_keys",
      "category_key",
      "subcategory_key",
      "product_keys",
      "panel_keys",
      "question",
      "answer",
      "canonical_url",
      "source_ref",
    ]),
    true,
  );
  assert.equal(
    detectWrongKnowledgeCsvContentType("faq", [
      "external_id",
      "locale",
      "audience_keys",
      "category_key",
      "subcategory_key",
      "product_keys",
      "panel_keys",
      "question",
      "answer",
      "canonical_url",
      "source_ref",
    ]),
    false,
  );
});
