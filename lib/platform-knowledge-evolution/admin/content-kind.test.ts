import assert from "node:assert/strict";
import test from "node:test";
import {
  filterArticlesByContentKind,
  resolvePlatformKnowledgeContentKind,
} from "./content-kind";

test("FAQ kind uses faq_update and pkcsv-faq without swallowing articles", () => {
  assert.equal(
    resolvePlatformKnowledgeContentKind({
      slug: "pkcsv-faq-demo-no",
      source: "faq_update",
    }),
    "faq",
  );
  assert.equal(
    resolvePlatformKnowledgeContentKind({
      slug: "pkcsv-article-demo-no",
      source: "internal_documentation",
    }),
    "article",
  );
  assert.equal(
    resolvePlatformKnowledgeContentKind({
      slug: "legacy-row",
      source: "internal_documentation",
      external_id: "aipify-academy-articles-v1-001-no",
    }),
    "article",
  );
  assert.equal(
    resolvePlatformKnowledgeContentKind({
      slug: "legacy-row",
      source: "faq_update",
      external_id: "aipify-academy-faq-v1-001-no",
    }),
    "faq",
  );
});

test("filterArticlesByContentKind does not double-count articles into FAQ", () => {
  const rows = [
    { slug: "pkcsv-faq-a-no", source: "faq_update" },
    { slug: "pkcsv-article-b-no", source: "internal_documentation" },
    { slug: "other", source: "internal_documentation" },
  ];
  assert.equal(filterArticlesByContentKind(rows, "faq").length, 1);
  assert.equal(filterArticlesByContentKind(rows, "article").length, 2);
});
