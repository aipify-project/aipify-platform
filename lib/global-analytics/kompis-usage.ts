/**
 * Kompis + knowledge engagement slice of Global Analytics.
 * Honest unavailable until Core exposes aggregates — never invent session counts.
 */

import {
  buildGlobalAnalyticsMetric,
  type GlobalAnalyticsMetric,
} from "./contract";

export const KOMPIS_USAGE_UNAVAILABLE_REASON =
  "Kompis usage aggregates are not exposed by a Core platform RPC yet. Event taxonomy is registered for consented GA4; Platform counts stay unavailable until a versioned usage RPC or Analytics Data API credential is approved.";

export const KNOWLEDGE_ENGAGEMENT_ROUTE = "/platform/knowledge/evolution-center" as const;

export type GlobalKompisUsageSlice = {
  sessions: GlobalAnalyticsMetric;
  navigationActions: GlobalAnalyticsMetric;
  faqViews: GlobalAnalyticsMetric;
  knowledgeArticleViews: GlobalAnalyticsMetric;
  notes: string[];
  knowledgeCenterHref: string;
};

/**
 * Build Kompis / knowledge engagement metrics.
 * Optional Core payload may supply counts later; until then all cards are unavailable.
 */
export function buildGlobalKompisUsageSlice(input?: {
  sessions?: number | null;
  navigationActions?: number | null;
  faqViews?: number | null;
  knowledgeArticleViews?: number | null;
  corePayloadPresent?: boolean;
}): GlobalKompisUsageSlice {
  const present = Boolean(input?.corePayloadPresent);
  const reason = KOMPIS_USAGE_UNAVAILABLE_REASON;

  return {
    sessions: buildGlobalAnalyticsMetric({
      id: "kompis_sessions",
      available: present && input?.sessions != null,
      value: input?.sessions ?? null,
      sourceContract: "product_analytics_kompis_events_v1",
      unavailableReason: reason,
      definitionId: "kompis_sessions",
    }),
    navigationActions: buildGlobalAnalyticsMetric({
      id: "kompis_navigation_actions",
      available: present && input?.navigationActions != null,
      value: input?.navigationActions ?? null,
      sourceContract: "product_analytics_kompis_events_v1",
      unavailableReason: reason,
      definitionId: "kompis_navigation_actions",
    }),
    faqViews: buildGlobalAnalyticsMetric({
      id: "kompis_faq_views",
      available: present && input?.faqViews != null,
      value: input?.faqViews ?? null,
      sourceContract: "product_analytics_kompis_events_v1",
      unavailableReason: reason,
      definitionId: "kompis_faq_views",
    }),
    knowledgeArticleViews: buildGlobalAnalyticsMetric({
      id: "knowledge_article_views",
      available: present && input?.knowledgeArticleViews != null,
      value: input?.knowledgeArticleViews ?? null,
      sourceContract: "get_knowledge_evolution_center",
      unavailableReason:
        "Article view aggregates are owned by Knowledge Evolution Center. Open that center for authorised engagement analytics — Global Analytics does not invent article metrics.",
      definitionId: "knowledge_article_views",
    }),
    notes: [
      KOMPIS_USAGE_UNAVAILABLE_REASON,
      "Knowledge engagement detail remains in Knowledge Evolution Center — Global Analytics links only.",
      "Do not publish knowledge drafts or enrich FAQ content from this surface.",
    ],
    knowledgeCenterHref: KNOWLEDGE_ENGAGEMENT_ROUTE,
  };
}
