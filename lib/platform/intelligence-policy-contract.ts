/**
 * Intelligence policy contract helpers.
 * Settings UI is informational. Authoritative Core enforcement for new gates
 * ships only after Staging YES apply of the consolidated SQL candidate.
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

export type IntelligencePolicyGateState =
  | "enforced_in_core"
  | "informational_ui_only"
  | "pending_staging_yes"
  | "denied_by_design";

export type IntelligencePolicyGate = {
  id: string;
  state: IntelligencePolicyGateState;
  /** Short operator-facing reason (not customer marketing copy). */
  detail: string;
};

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
 */
export function assertIntelligencePromotePayloadMetadataOnly(
  payload: Record<string, unknown>,
): { ok: true } | { ok: false; reason: string; key: string } {
  const forbidden = new Set(
    (FORBIDDEN_METRIC_FIELDS as readonly string[]).map((k) => k.toLowerCase()),
  );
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

export function assertGlobalPromotionRequiresHumanReview(input: {
  targetEnvironment: string | null | undefined;
  humanReviewRecorded: boolean;
  actorIsPlatformAdmin: boolean;
}): { ok: true } | { ok: false; reason: string } {
  const env = `${input.targetEnvironment ?? ""}`.toLowerCase();
  if (env !== "global" && env !== "approve_global" && env !== "approve") {
    return { ok: true };
  }
  if (!input.actorIsPlatformAdmin) {
    return { ok: false, reason: "non_admin_cannot_promote_global" };
  }
  if (!input.humanReviewRecorded) {
    return { ok: false, reason: "global_promotion_requires_human_review_record" };
  }
  return { ok: true };
}

/**
 * Upsert / ingest gate — unknown consent or missing tenant scope fails closed.
 * `learningConsentKnown` false ⇒ deny for tenant-isolated environments.
 */
export function assertIntelligencePatternIngest(input: {
  environment: string | null | undefined;
  tenantId: string | null | undefined;
  /** True when customer_learning_settings was read and learning is not disabled. */
  learningConsentKnown: boolean;
  /** True when learning_mode is disabled or adaptive_consent revoked when required. */
  learningDenied: boolean;
  patternTitle: string | null | undefined;
  suggestedAction: string | null | undefined;
  extraPayload?: Record<string, unknown>;
}): { ok: true } | { ok: false; reason: string } {
  const envCheck = assertIntelligenceEnvironmentType(input.environment);
  if (!envCheck.ok) return envCheck;

  if (requiresTenantIsolation(envCheck.environment)) {
    if (!input.tenantId) {
      return { ok: false, reason: "tenant_id_required_for_scoped_environment" };
    }
  }
  // Customer/enterprise reuse Learning Engine consent; pilot requires tenant_id only.
  if (envCheck.environment === "customer" || envCheck.environment === "enterprise") {
    if (!input.learningConsentKnown) {
      return { ok: false, reason: "unknown_learning_consent_fail_closed" };
    }
    if (input.learningDenied) {
      return { ok: false, reason: "learning_disabled_or_consent_revoked" };
    }
  }

  const title = `${input.patternTitle ?? ""}`.trim();
  const action = `${input.suggestedAction ?? ""}`.trim();
  if (!title) return { ok: false, reason: "pattern_title_required" };
  if (!action) return { ok: false, reason: "suggested_action_required" };

  if (input.extraPayload) {
    const meta = assertIntelligencePromotePayloadMetadataOnly(input.extraPayload);
    if (!meta.ok) return { ok: false, reason: meta.reason };
  }

  return { ok: true };
}

export function assertIntelligenceReviewAction(input: {
  action: string | null | undefined;
  actorIsPlatformAdmin: boolean;
  /** Approve-to-global implies human review is this request — recorded by Core RPC. */
  recordsHumanReview: boolean;
  currentApprovalStatus?: string | null;
  notesPayload?: Record<string, unknown> | null;
}): { ok: true; promotesGlobal: boolean } | { ok: false; reason: string } {
  if (!input.actorIsPlatformAdmin) {
    return { ok: false, reason: "non_admin_cannot_review_intelligence_pattern" };
  }
  const action = `${input.action ?? ""}`.trim();
  const promotesGlobal = action === "approve_global" || action === "approve";
  if (promotesGlobal) {
    const status = `${input.currentApprovalStatus ?? ""}`.toLowerCase();
    if (status === "rejected" || status === "archived") {
      return { ok: false, reason: "cannot_promote_rejected_or_archived_pattern" };
    }
    if (!input.recordsHumanReview) {
      return { ok: false, reason: "global_promotion_requires_human_review_record" };
    }
  }
  if (input.notesPayload) {
    const meta = assertIntelligencePromotePayloadMetadataOnly(input.notesPayload);
    if (!meta.ok) return { ok: false, reason: meta.reason };
  }
  return { ok: true, promotesGlobal };
}

/**
 * Authoritative inventory for Settings honesty — do not claim pending gates as live.
 */
export function listIntelligencePolicyEnforcementGates(): IntelligencePolicyGate[] {
  return [
    {
      id: "settings_surface",
      state: "informational_ui_only",
      detail: "Intelligence Settings explains policy; it does not write Core gates.",
    },
    {
      id: "platform_admin_rpc_gate",
      state: "enforced_in_core",
      detail: "Existing get_*/review_* RPCs require is_platform_admin().",
    },
    {
      id: "human_review_audit_row",
      state: "enforced_in_core",
      detail: "review_intelligence_pattern inserts intelligence_reviews before promote.",
    },
    {
      id: "environment_type_scope",
      state: "enforced_in_core",
      detail: "intelligence_patterns.environment_type CHECK / column scope exists.",
    },
    {
      id: "auto_promote_to_global",
      state: "denied_by_design",
      detail: "No automatic promote-to-global path; approve_global is explicit.",
    },
    {
      id: "tenant_isolation_on_upsert",
      state: "pending_staging_yes",
      detail: "Require tenant_id for customer/enterprise/pilot on upsert_intelligence_pattern.",
    },
    {
      id: "customer_learning_consent_on_upsert",
      state: "pending_staging_yes",
      detail: "Fail closed when customer_learning_settings unknown/disabled for scoped tenants.",
    },
    {
      id: "reject_archived_promote_block",
      state: "pending_staging_yes",
      detail: "Block approve_global when pattern is rejected/archived.",
    },
    {
      id: "metadata_only_promote_payload",
      state: "pending_staging_yes",
      detail: "Core-side deny of forbidden content keys on promote/upsert text fields.",
    },
    {
      id: "enterprise_maps_to_tenant_isolation",
      state: "pending_staging_yes",
      detail: "Treat enterprise like customer for tenant_id + consent fail-closed.",
    },
  ];
}

export function mapGateStateToStatusKind(
  state: IntelligencePolicyGateState,
): "verified" | "information" | "waiting" | "not_allowed" {
  switch (state) {
    case "enforced_in_core":
      return "verified";
    case "informational_ui_only":
      return "information";
    case "pending_staging_yes":
      return "waiting";
    case "denied_by_design":
      return "not_allowed";
  }
}
