import assert from "node:assert/strict";
import test from "node:test";
import {
  enrichArticleForAdmin,
  filterKnowledgeAdminArticles,
  shouldClearEditorSelection,
  type KnowledgeAdminArticleView,
} from "./filters";
import { buildKnowledgeLocaleFilterOptions } from "./locale-filters";
import {
  evaluateTranslationCompleteness,
  translationBadgeForArticle,
} from "./translation-status";
import type { KnowledgeArticle } from "../types";

function article(partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "slug" | "title">): KnowledgeArticle {
  return {
    source: "internal_documentation",
    workflow_status: "draft",
    health_status: "needs_review",
    health_score: 40,
    usage_frequency: 0,
    helpfulness_rating: 0,
    resolution_effectiveness: 0,
    freshness_score: 40,
    feedback_sentiment: 0,
    owner: "aipify_internal_csv_import",
    summary: "body",
    localizations: [
      { locale: "no", translation_status: "pending", updated_at: "" },
      { locale: "en", translation_status: "pending", updated_at: "" },
      { locale: "sv", translation_status: "pending", updated_at: "" },
      { locale: "da", translation_status: "pending", updated_at: "" },
      { locale: "pl", translation_status: "pending", updated_at: "" },
      { locale: "uk", translation_status: "pending", updated_at: "" },
      { locale: "es", translation_status: "pending", updated_at: "" },
    ],
    created_at: "",
    updated_at: "",
    published_at: null,
    ...partial,
  };
}

const five: KnowledgeArticle[] = [
  article({
    id: "1",
    slug: "pkcsv-faq-owner-qa-install-no-no",
    title: "NO",
    audiences: ["platform_admin", "platform_support"],
    category_key: "install",
    subcategory_key: "wordpress",
    locale: "no",
    external_id: "owner-qa-install-no",
  }),
  article({
    id: "2",
    slug: "pkcsv-faq-owner-qa-subscription-en-en",
    title: "EN",
    audiences: ["app_customer"],
    category_key: "subscription",
    subcategory_key: "plans",
    locale: "en",
    external_id: "owner-qa-subscription-en",
  }),
  article({
    id: "3",
    slug: "pkcsv-faq-owner-qa-team-sv-sv",
    title: "SV",
    audiences: ["app_customer", "platform_support"],
    category_key: "team",
    subcategory_key: "roles",
    locale: "sv",
    external_id: "owner-qa-team-sv",
  }),
  article({
    id: "4",
    slug: "pkcsv-faq-owner-qa-support-da-da",
    title: "DA",
    audiences: ["platform_support"],
    category_key: "support",
    subcategory_key: "tickets",
    locale: "da",
    external_id: "owner-qa-support-da",
  }),
  article({
    id: "5",
    slug: "pkcsv-faq-owner-qa-onboarding-pl-pl",
    title: "PL",
    audiences: ["app_customer"],
    category_key: "onboarding",
    subcategory_key: "first-login",
    locale: "pl",
    external_id: "owner-qa-onboarding-pl",
  }),
];

test("locale counts use actual variant only — not pending localization shells", () => {
  const options = buildKnowledgeLocaleFilterOptions(five);
  const byLocale = Object.fromEntries(options.map((o) => [o.locale, o.count]));
  assert.equal(byLocale.no, 1);
  assert.equal(byLocale.en, 1);
  assert.equal(byLocale.sv, 1);
  assert.equal(byLocale.da, 1);
  assert.equal(byLocale.pl, 1);
  assert.equal(byLocale.uk ?? 0, 0);
  assert.equal(byLocale.es ?? 0, 0);
});

test("locale filter keeps only matching variant", () => {
  const views = five.map(enrichArticleForAdmin);
  const filtered = filterKnowledgeAdminArticles(views, {
    locale: "no",
    categoryKey: "all",
    subcategoryKey: "all",
    productKey: "all",
    panelKey: "all",
    audience: "all",
    workflowStatus: "all",
    query: "",
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.variantLocale, "no");
  assert.equal(filtered[0]?.categoryKey, "install");
  assert.equal(filtered[0]?.subcategoryKey, "wordpress");
});

test("enrich reads audiences and does not invent General", () => {
  const view = enrichArticleForAdmin(five[0]!);
  assert.deepEqual(view.audiences, ["platform_admin", "platform_support"]);
  assert.equal(view.categoryKey, "install");
  assert.equal(view.categoryUnassigned, false);
  const bare = enrichArticleForAdmin(
    article({ id: "x", slug: "pkcsv-faq-owner-qa-install-no-no", title: "NO" }),
  );
  assert.equal(bare.categoryKey, null);
  assert.equal(bare.categoryUnassigned, true);
  assert.deepEqual(bare.audiences, []);
});

test("standalone source rows are not outdated merely for missing siblings", () => {
  const completeness = evaluateTranslationCompleteness(five);
  for (const row of five) {
    const badge = translationBadgeForArticle(row, completeness);
    assert.notEqual(badge, "outdated");
    assert.ok(badge === "source" || badge === "partial" || badge === "complete");
  }
});

test("selection clears when filter excludes current row", () => {
  const views = five.map(enrichArticleForAdmin) as KnowledgeAdminArticleView[];
  const filtered = filterKnowledgeAdminArticles(views, {
    locale: "pl",
    categoryKey: "all",
    subcategoryKey: "all",
    productKey: "all",
    panelKey: "all",
    audience: "all",
    workflowStatus: "all",
    query: "",
  });
  assert.equal(shouldClearEditorSelection("1", filtered), true);
  assert.equal(shouldClearEditorSelection("5", filtered), false);
});
