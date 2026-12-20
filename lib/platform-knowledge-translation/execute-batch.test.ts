import assert from "node:assert/strict";
import test from "node:test";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import {
  knowledgeTranslationUnitKey,
  listPendingKnowledgeTranslationUnits,
} from "./execute-batch";
import type { KnowledgeTranslationUnitPlan } from "./types";

function article(
  partial: Partial<KnowledgeArticle> & Pick<KnowledgeArticle, "id" | "title" | "slug">,
): KnowledgeArticle {
  return {
    source: "faq_update",
    workflow_status: "draft",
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

function unit(
  identityKey: string,
  targetLocale: string,
  action: KnowledgeTranslationUnitPlan["action"] = "translate",
): KnowledgeTranslationUnitPlan {
  return {
    kind: "faq",
    identityKey,
    sourceArticleId: `${identityKey}-src`,
    sourceExternalId: identityKey,
    sourceLocale: "no",
    sourceRevision: "rev-1",
    targetLocale,
    action,
    estimatedInputChars: 40,
  };
}

test("already saved translation targets do not occupy the next execute batch", () => {
  const pending = listPendingKnowledgeTranslationUnits({
    units: [unit("help", "sv"), unit("help", "da"), unit("help", "en")],
    articles: [
      article({
        id: "sv-1",
        title: "Help SV",
        slug: "pkcsv-faq-help-sv",
        locale: "sv",
        external_id: "help-sv",
      }),
    ],
  });

  assert.deepEqual(
    pending.map((row) => row.targetLocale),
    ["da", "en"],
  );
});

test("failed unit keys can be excluded so continuation does not retry the same batch forever", () => {
  const failed = unit("help", "sv");
  const pending = listPendingKnowledgeTranslationUnits({
    units: [failed, unit("help", "da")],
    articles: [],
    excludeKeys: new Set([knowledgeTranslationUnitKey(failed)]),
  });

  assert.equal(pending.length, 1);
  assert.equal(pending[0]?.targetLocale, "da");
});
