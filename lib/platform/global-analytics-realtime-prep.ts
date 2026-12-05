/**
 * Global Analytics & Realtime Intelligence — preparation only.
 * Reuses Platform Analytics V2 + Kompis knowledge event contracts.
 * No SQL apply, no Production writes, no commercial Kompis runtime changes.
 */

import {
  KOMPIS_KNOWLEDGE_ANALYTICS_EVENTS,
  type KompisKnowledgeAnalyticsEvent,
} from "@/lib/platform-kompis-knowledge-video/analytics-events";
import { PLATFORM_ANALYTICS_KPI_DEFINITIONS } from "@/lib/platform-analytics/definitions";

export const GLOBAL_ANALYTICS_REALTIME_PREP_STATUS = {
  code: "prep_only",
  sql: "not_authorized",
  productionSql: "no",
  commercialKompisRuntime: "frozen",
  videoE2E: "hold",
} as const;

/** Surfaces in scope for independent prep (read/contract only). */
export const GLOBAL_ANALYTICS_PREP_SURFACES = [
  "platform_analytics_overview",
  "platform_analytics_journey",
  "kompis_knowledge_video_events",
  "presence_activity_aggregates",
  "intelligence_pattern_counts_metadata_only",
] as const;

export type GlobalAnalyticsPrepSurface = (typeof GLOBAL_ANALYTICS_PREP_SURFACES)[number];

export type RealtimeIntelligenceCue = {
  id: string;
  surface: GlobalAnalyticsPrepSurface;
  observation: string;
  nextStep: string;
  /** Never claim live causality or customer content. */
  evidence: "metadata_only";
};

const EVENT_TO_SURFACE: Record<KompisKnowledgeAnalyticsEvent, GlobalAnalyticsPrepSurface> = {
  kompis_video_start: "kompis_knowledge_video_events",
  kompis_video_complete: "kompis_knowledge_video_events",
  kompis_guidance_click: "kompis_knowledge_video_events",
  kompis_install_verified: "kompis_knowledge_video_events",
  kompis_support_after_guidance: "kompis_knowledge_video_events",
  kompis_youtube_referral: "kompis_knowledge_video_events",
  kompis_knowledge_suggestion_created: "kompis_knowledge_video_events",
  kompis_knowledge_improvement_published: "kompis_knowledge_video_events",
  kompis_ask_latency: "kompis_knowledge_video_events",
  kompis_ask_cost: "kompis_knowledge_video_events",
};

export function mapKompisEventToPrepSurface(
  event: KompisKnowledgeAnalyticsEvent,
): GlobalAnalyticsPrepSurface {
  return EVENT_TO_SURFACE[event];
}

export function listReusablePlatformAnalyticsKpiIds(): string[] {
  return PLATFORM_ANALYTICS_KPI_DEFINITIONS.map((k) => k.id);
}

export function buildRealtimeIntelligencePrepCues(): RealtimeIntelligenceCue[] {
  return [
    {
      id: "reuse_platform_analytics_v2",
      surface: "platform_analytics_overview",
      observation:
        "Platform Analytics V2 already exposes Core KPIs without inventing FX or GA4 imports.",
      nextStep:
        "Wire Realtime Intelligence read models to existing get_platform_metrics / journey RPCs only.",
      evidence: "metadata_only",
    },
    {
      id: "reuse_kompis_knowledge_events",
      surface: "kompis_knowledge_video_events",
      observation: `Kompis knowledge events sealed (${KOMPIS_KNOWLEDGE_ANALYTICS_EVENTS.length}) with consent + forbidden-field gates.`,
      nextStep:
        "Aggregate consented event counts into Platform Analytics; never store question/answer text.",
      evidence: "metadata_only",
    },
    {
      id: "presence_aggregates_only",
      surface: "presence_activity_aggregates",
      observation:
        "Presence events are operational transparency — counts and risk labels, not customer content.",
      nextStep:
        "After Staging Presence foundation exists, expose platform-surface aggregates only.",
      evidence: "metadata_only",
    },
    {
      id: "intelligence_metadata_counts",
      surface: "intelligence_pattern_counts_metadata_only",
      observation:
        "Intelligence queue counts are safe for Platform Admin; pattern payloads stay metadata-only.",
      nextStep:
        "Depend on Intelligence Policy Core enforcement before any realtime promote signals.",
      evidence: "metadata_only",
    },
  ];
}

export function assertGlobalAnalyticsPrepNotLive(): {
  ok: true;
  status: typeof GLOBAL_ANALYTICS_REALTIME_PREP_STATUS;
} {
  return { ok: true, status: GLOBAL_ANALYTICS_REALTIME_PREP_STATUS };
}
