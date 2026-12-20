import assert from "node:assert/strict";
import test from "node:test";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { resolveKnowledgeTranslationIdentityKey } from "./identity";
import { buildKnowledgeTranslationPlan } from "./plan";
import { assertPaidTranslationStartAllowed, estimateKnowledgeTranslationCost } from "./cost";
import { validateTranslatedKnowledgeFields } from "./quality";
import { mockTranslateKnowledgeUnit } from "./mock-provider";
import { KNOWLEDGE_TRANSLATION_SOURCE_LOCALE } from "./types";

function article(partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "slug" | "title">): KnowledgeArticle {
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
    owner: "platform",
    summary: partial.summary ?? "Kroppstekst med {{name}} og 42 dager.",
    localizations: [],
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    published_at: null,
    locale: "no",
    external_id: null,
    category_key: "support",
    ...partial,
  };
}

test("T01 identity: locale-suffixed external ids share one key", () => {
  assert.equal(
    resolveKnowledgeTranslationIdentityKey({
      id: "1",
      slug: "pkcsv-faq-onboarding-help-no",
      external_id: "onboarding-help-no",
      locale: "no",
    }),
    "onboarding-help",
  );
  assert.equal(
    resolveKnowledgeTranslationIdentityKey({
      id: "2",
      slug: "pkcsv-faq-onboarding-help-sv",
      external_id: "onboarding-help-sv",
      locale: "sv",
    }),
    "onboarding-help",
  );
});

test("T01/T02 plan: missing locales from Norwegian sources, skips existing", () => {
  const articles = [
    article({
      id: "a-no",
      slug: "pkcsv-article-welcome-pack-no",
      title: "Velkommen",
      locale: "no",
      external_id: "welcome-pack-no",
      source_content_hash: "rev-1",
    }),
    article({
      id: "a-sv",
      slug: "pkcsv-article-welcome-pack-sv",
      title: "Välkommen",
      locale: "sv",
      external_id: "welcome-pack-sv",
      source_content_hash: "rev-1",
      workflow_status: "published",
      published_at: "2026-12-02T00:00:00.000Z",
    }),
    article({
      id: "f-no",
      slug: "pkcsv-faq-hours-no",
      title: "Åpningstider?",
      locale: "no",
      external_id: "hours-no",
      source: "faq_update",
      source_content_hash: "faq-1",
    }),
  ];

  const plan = buildKnowledgeTranslationPlan({
    articles,
    scope: "all_articles",
    mode: "missing_only",
    targetLocales: ["sv", "da", "en", KNOWLEDGE_TRANSLATION_SOURCE_LOCALE],
  });

  assert.equal(plan.sourceLocale, "no");
  assert.ok(!plan.targetLocales.includes("no"));
  assert.equal(plan.uniqueSourceCount, 1);
  assert.equal(plan.unitsSkippedExisting, 1); // sv exists
  assert.equal(plan.unitsToTranslate, 2); // da + en
  assert.equal(plan.cost.pricingAvailable, true);
  assert.equal(typeof plan.cost.estimatedTotal, "number");

  const faqPlan = buildKnowledgeTranslationPlan({
    articles,
    scope: "all_faq",
    mode: "missing_only",
    targetLocales: ["sv", "da"],
  });
  assert.equal(faqPlan.uniqueSourceCount, 1);
  assert.equal(faqPlan.unitsToTranslate, 2);
});

test("T04 dedupe: selected scope and skip existing without translate action", () => {
  const articles = [
    article({
      id: "a-no",
      slug: "pkcsv-article-welcome-pack-no",
      title: "Velkommen",
      locale: "no",
      external_id: "welcome-pack",
      source_content_hash: "rev-1",
    }),
    article({
      id: "a-en",
      slug: "pkcsv-article-welcome-pack-en",
      title: "Welcome",
      locale: "en",
      external_id: "welcome-pack",
      source_content_hash: "rev-1",
    }),
  ];
  const plan = buildKnowledgeTranslationPlan({
    articles,
    scope: "selected_articles",
    mode: "missing_only",
    targetLocales: ["en", "da"],
    selectedIds: ["a-no"],
  });
  const actions = plan.units.map((unit) => `${unit.targetLocale}:${unit.action}`);
  assert.deepEqual(actions.sort(), ["da:translate", "en:skip_existing"].sort());
  assert.equal(plan.unitsToTranslate, 1);
});

test("T06 stale: refresh outdated drafts; published targets become conflicts", () => {
  const articles = [
    article({
      id: "a-no",
      slug: "pkcsv-article-welcome-pack-no",
      title: "Velkommen v2",
      locale: "no",
      external_id: "welcome-pack",
      source_content_hash: "rev-2",
    }),
    article({
      id: "a-da",
      slug: "pkcsv-article-welcome-pack-da",
      title: "Velkommen",
      locale: "da",
      external_id: "welcome-pack",
      source_content_hash: "rev-1",
      workflow_status: "draft",
    }),
    article({
      id: "a-sv",
      slug: "pkcsv-article-welcome-pack-sv",
      title: "Välkommen",
      locale: "sv",
      external_id: "welcome-pack",
      source_content_hash: "rev-1",
      workflow_status: "published",
      published_at: "2026-12-02T00:00:00.000Z",
    }),
  ];
  const plan = buildKnowledgeTranslationPlan({
    articles,
    scope: "all_articles",
    mode: "refresh_outdated_as_draft",
    targetLocales: ["da", "sv"],
  });
  assert.equal(plan.unitsOutdated, 1);
  assert.equal(plan.unitsConflict, 1);
  assert.ok(plan.units.some((unit) => unit.targetLocale === "da" && unit.action === "refresh_outdated"));
  assert.ok(plan.units.some((unit) => unit.targetLocale === "sv" && unit.action === "skip_existing"));
});

test("T07 quality: empty, copied, truncation, placeholders, numbers", () => {
  assert.ok(
    validateTranslatedKnowledgeFields({
      sourceTitle: "Hei",
      sourceBody: "Tekst",
      translatedTitle: "",
      translatedBody: "",
    }).some((issue) => issue.code === "empty_title"),
  );
  assert.ok(
    validateTranslatedKnowledgeFields({
      sourceTitle: "Hei",
      sourceBody: "Tekst",
      translatedTitle: "Hei",
      translatedBody: "Tekst",
    }).some((issue) => issue.code === "copied_source"),
  );
  const long = "x".repeat(100);
  assert.ok(
    validateTranslatedKnowledgeFields({
      sourceTitle: "Hei",
      sourceBody: long,
      translatedTitle: "Hi",
      translatedBody: "short",
    }).some((issue) => issue.code === "truncated"),
  );
  assert.ok(
    validateTranslatedKnowledgeFields({
      sourceTitle: "Hei",
      sourceBody: "Hello {{name}} 12",
      translatedTitle: "Hi",
      translatedBody: "Hello 12",
    }).some((issue) => issue.code === "placeholder_lost"),
  );
  assert.ok(
    validateTranslatedKnowledgeFields({
      sourceTitle: "Hei",
      sourceBody: "Vent 3 dager og 5 timer",
      translatedTitle: "Hi",
      translatedBody: "Wait 3 days",
    }).some((issue) => issue.code === "number_changed"),
  );
});

test("T03/T10 mock translator + paid start blocked without pricing", () => {
  const mock = mockTranslateKnowledgeUnit({
    sourceTitle: "Velkommen",
    sourceBody: "Bruk {{name}} innen 14 dager.",
    targetLocale: "en",
  });
  assert.match(mock.title, /^\[en\]/);
  assert.match(mock.body, /\[en draft\]/);
  assert.equal(mock.issues.length, 0);

  const cost = estimateKnowledgeTranslationCost([
    {
      kind: "article",
      identityKey: "welcome",
      sourceArticleId: "1",
      sourceExternalId: "welcome",
      sourceLocale: "no",
      sourceRevision: "r1",
      targetLocale: "en",
      action: "translate",
      estimatedInputChars: 40,
    },
  ]);
  assert.equal(cost.pricingAvailable, true);
  assert.equal(typeof cost.estimatedTotal, "number");
  assert.equal(assertPaidTranslationStartAllowed(cost).ok, true);
  assert.equal(assertPaidTranslationStartAllowed({ ...cost, estimatedUnits: 0 }).ok, false);
});

test("T08 source locale constant is Norwegian Core code no", () => {
  assert.equal(KNOWLEDGE_TRANSLATION_SOURCE_LOCALE, "no");
});

test("T09 selected English FAQ uses the selected row locale when source is omitted", () => {
  const articles = [
    article({
      id: "faq-en",
      slug: "pkcsv-faq-hours-en",
      title: "Opening hours?",
      locale: "en",
      external_id: "hours-en",
      source: "faq_update",
      source_content_hash: "faq-en-1",
    }),
  ];
  const plan = buildKnowledgeTranslationPlan({
    articles,
    scope: "selected_faq",
    mode: "missing_only",
    targetLocales: ["sv", "en"],
    selectedIds: ["faq-en"],
  });
  assert.equal(plan.sourceLocale, "en");
  assert.equal(plan.uniqueSourceCount, 1);
  assert.equal(plan.unitsToTranslate, 1);
  assert.equal(plan.units[0]?.sourceLocale, "en");
  assert.equal(plan.units[0]?.targetLocale, "sv");
  assert.equal(plan.units[0]?.action, "translate");
});
