/**
 * Intelligence policy contract helpers (TypeScript-side).
 * Settings UI remains informational — these guards document authoritative shapes
 * and deny unsafe promote payloads locally. Core RPC enforcement still requires
 * a separate owner YES (see AIPIFY_PLATFORM_INTELLIGENCE_POLICY_ENFORCEMENT_GAP_PLAN).
 */

import { FORBIDDEN_METRIC_FIELDS } from "@/lib/impact/privacy";

export const INTELLIGENCE_ENVIRONMENT_TYPES = [
  "internal",
  "pilot",
  "customer",
  "enterprise",
  "global",
] as const;

export type IntelligenceEnvironmentType = (typeof INTELLIGENCE_ENVIRONMENT_TYPES)[number];

/** Platform Intelligence Settings page does not write Core policy. */
export const INTELLIGENCE_SETTINGS_ENFORCEMENT = "informational" as const;

/** Environments that require tenant_id isolation (enterprise maps like customer). */
export const TENANT_ISOLATED_INTELLIGENCE_ENVIRONMENTS: readonly IntelligenceEnvironmentType[] = [
  "customer",
  "enterprise",
  "pilot",
] as const;

export function isIntelligenceSettingsInformational(): boolean {
  return INTELLIGENCE_SETTINGS_ENFORCEMENT === "informational";
}

export function requiresTenantIsolation(
  environment: string | null | undefined,
): boolean {
  const env = `${environment ?? ""}`.toLowerCase().trim();
  return (TENANT_ISOLATED_INTELLIGENCE_ENVIRONMENTS as readonly string[]).includes(env);
}

export function assertIntelligenceEnvironmentType(
  environment: string | null | undefined,
): { ok: true; environment: IntelligenceEnvironmentType } | { ok: false; reason: string } {
  const env = `${environment ?? ""}`.toLowerCase().trim();
  if (!(INTELLIGENCE_ENVIRONMENT_TYPES as readonly string[]).includes(env)) {
    return { ok: false, reason: "unknown_intelligence_environment_type" };
  }
  return { ok: true, environment: env as IntelligenceEnvironmentType };
}

/**
 * Metadata-only promote: reject payloads that include forbidden content keys.
 * Reuses impact privacy denylist as the shared forbidden-key vocabulary.
 */
export function assertIntelligencePromotePayloadMetadataOnly(
  payload: Record<string, unknown>,
): { ok: true } | { ok: false; reason: string; key: string } {
  const forbidden = new Set(
    (FORBIDDEN_METRIC_FIELDS as readonly string[]).map((k) => k.toLowerCase()),
  );
  // Extra intelligence-specific content keys that must never ride promote payloads.
  for (const extra of [
    "email_body",
    "chat_transcript",
    "raw_conversation",
    "customer_name",
    "payment_card",
    "password",
  ]) {
    forbidden.add(extra);
  }

  for (const key of Object.keys(payload)) {
    if (forbidden.has(key.toLowerCase())) {
      return { ok: false, reason: "forbidden_content_key_in_promote_payload", key };
    }
  }
  return { ok: true };
}

/**
 * Global promotion must go through human review — client/code must not auto-promote.
 */
export function assertGlobalPromotionRequiresHumanReview(input: {
  targetEnvironment: string | null | undefined;
  humanReviewRecorded: boolean;
  actorIsPlatformAdmin: boolean;
}): { ok: true } | { ok: false; reason: string } {
  const env = `${input.targetEnvironment ?? ""}`.toLowerCase();
  if (env !== "global") return { ok: true };
  if (!input.actorIsPlatformAdmin) {
    return { ok: false, reason: "non_admin_cannot_promote_global" };
  }
  if (!input.humanReviewRecorded) {
    return { ok: false, reason: "global_promotion_requires_human_review_record" };
  }
  return { ok: true };
}
