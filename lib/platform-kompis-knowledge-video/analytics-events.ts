/**
 * Knowledge / video analytics events — reuse Global Analytics / Core ledger.
 * Never include raw chat text or credentials. No causality claims.
 */

export const KOMPIS_KNOWLEDGE_ANALYTICS_EVENTS = [
  "kompis_video_start",
  "kompis_video_complete",
  "kompis_guidance_click",
  "kompis_install_verified",
  "kompis_support_after_guidance",
  "kompis_youtube_referral",
  "kompis_knowledge_suggestion_created",
  "kompis_knowledge_improvement_published",
  "kompis_ask_latency",
  "kompis_ask_cost",
] as const;

export type KompisKnowledgeAnalyticsEvent =
  (typeof KOMPIS_KNOWLEDGE_ANALYTICS_EVENTS)[number];

export type KompisKnowledgeAnalyticsPayload = {
  event: KompisKnowledgeAnalyticsEvent;
  workspace: string;
  locale: string;
  productRef?: string | null;
  panelRef?: string | null;
  videoId?: string | null;
  suggestionId?: string | null;
  /** Opaque fingerprint only — never raw question text. */
  questionFingerprint?: string | null;
  durationMs?: number | null;
  modelProfile?: string | null;
  costUnits?: number | null;
  consentGranted: boolean;
  dedupeKey: string;
};

const FORBIDDEN_PAYLOAD_KEYS = [
  "message",
  "question",
  "answer",
  "chat",
  "password",
  "token",
  "secret",
  "credential",
  "email",
  "phone",
] as const;

export function sanitizeKompisKnowledgeAnalyticsPayload(
  payload: KompisKnowledgeAnalyticsPayload,
): { ok: true; payload: KompisKnowledgeAnalyticsPayload } | { ok: false; reason: string } {
  if (!payload.consentGranted) {
    return { ok: false, reason: "consent_required" };
  }
  if (!(KOMPIS_KNOWLEDGE_ANALYTICS_EVENTS as readonly string[]).includes(payload.event)) {
    return { ok: false, reason: "invalid_event" };
  }
  if (!payload.dedupeKey.trim()) {
    return { ok: false, reason: "dedupe_required" };
  }
  const asRecord = payload as unknown as Record<string, unknown>;
  for (const key of FORBIDDEN_PAYLOAD_KEYS) {
    if (key in asRecord && asRecord[key] != null) {
      return { ok: false, reason: `forbidden_field_${key}` };
    }
  }
  return { ok: true, payload };
}
