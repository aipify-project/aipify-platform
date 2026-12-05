/**
 * Read-only provenance classification for intelligence surfaces.
 * Does not mutate Core data — only interprets existing contract fields for UI honesty.
 *
 * Title, environment, and age are indications only.
 * `verified_operational` requires explicit operationalEvidence from the caller
 * (never inferred from missing fixture cues alone).
 */

export type IntelligenceProvenanceKind =
  | "verified_operational"
  | "historical"
  | "fixture_or_seed"
  | "unknown";

export type IntelligenceProvenance = {
  kind: IntelligenceProvenanceKind;
  /** ISO timestamp used for freshness when available */
  observedAt: string | null;
  ageDays: number | null;
  /** Short machine reason for RESULT / operator honesty (not customer copy) */
  reason: string;
};

/** Known Phase-12 seed pattern titles (migration 20260610310000). */
export const KNOWN_INTELLIGENCE_SEED_TITLES = [
  "support tickets peak near trial expiration",
  "webhook failures increase after integration updates",
  "customers completing onboarding require less support",
  "billing confusion trends before subscription renewal",
] as const;

const HISTORICAL_AGE_DAYS = 120;

function parseTs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function looksLikeFixtureOrSeed(input: {
  title?: string | null;
  environment?: string | null;
  approvedBy?: string | null;
  reviewer?: string | null;
}): boolean {
  const title = `${input.title ?? ""}`.toLowerCase().trim();
  const env = `${input.environment ?? ""}`.toLowerCase();
  const approvedBy = `${input.approvedBy ?? ""}`.toLowerCase();
  const reviewer = `${input.reviewer ?? ""}`.toLowerCase();

  if (
    title.includes("seed") ||
    title.includes("fixture") ||
    title.includes("synth") ||
    title.includes("demo") ||
    env.includes("fixture") ||
    env.includes("seed")
  ) {
    return true;
  }

  if (
    approvedBy.includes("system-seed") ||
    approvedBy.includes("seed") ||
    reviewer.includes("system-seed")
  ) {
    return true;
  }

  return KNOWN_INTELLIGENCE_SEED_TITLES.includes(
    title as (typeof KNOWN_INTELLIGENCE_SEED_TITLES)[number],
  );
}

export function classifyIntelligenceProvenance(input: {
  title?: string | null;
  environment?: string | null;
  firstDetected?: string | null;
  lastDetected?: string | null;
  recordedAt?: string | null;
  approvedBy?: string | null;
  reviewer?: string | null;
  /**
   * Caller must set true only with documented live operational evidence
   * (e.g. same-RPC live execution count > 0 with fresh timestamp).
   * Environment labels alone are never enough.
   */
  operationalEvidence?: boolean;
  nowMs?: number;
}): IntelligenceProvenance {
  const now = input.nowMs ?? Date.now();
  const observedMs =
    parseTs(input.lastDetected) ?? parseTs(input.recordedAt) ?? parseTs(input.firstDetected);
  const ageDays = observedMs == null ? null : Math.max(0, (now - observedMs) / 86_400_000);
  const observedAt = observedMs != null ? new Date(observedMs).toISOString() : null;

  if (looksLikeFixtureOrSeed(input)) {
    return {
      kind: "fixture_or_seed",
      observedAt,
      ageDays,
      reason: "title_env_or_approved_by_matches_seed_or_fixture_signal",
    };
  }

  if (ageDays != null && ageDays > HISTORICAL_AGE_DAYS) {
    return {
      kind: "historical",
      observedAt,
      ageDays,
      reason: `observed_age_days_${Math.floor(ageDays)}_gt_${HISTORICAL_AGE_DAYS}`,
    };
  }

  if (input.operationalEvidence === true) {
    return {
      kind: "verified_operational",
      observedAt,
      ageDays,
      reason: "caller_supplied_operational_evidence",
    };
  }

  return {
    kind: "unknown",
    observedAt,
    ageDays,
    reason:
      observedMs == null
        ? "no_timestamp_and_no_operational_evidence"
        : "timestamp_present_but_no_operational_evidence_env_alone_insufficient",
  };
}

export function intelligenceProvenanceLabel(
  kind: IntelligenceProvenanceKind,
  labels: Record<IntelligenceProvenanceKind, string>,
): string {
  return labels[kind];
}
