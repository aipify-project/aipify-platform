/**
 * Read-only provenance classification for intelligence surfaces.
 * Does not mutate Core data — only interprets existing timestamps/env/title for UI honesty.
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
};

function parseTs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function classifyIntelligenceProvenance(input: {
  title?: string | null;
  environment?: string | null;
  firstDetected?: string | null;
  lastDetected?: string | null;
  recordedAt?: string | null;
  nowMs?: number;
}): IntelligenceProvenance {
  const now = input.nowMs ?? Date.now();
  const title = `${input.title ?? ""}`.toLowerCase();
  const env = `${input.environment ?? ""}`.toLowerCase();
  const observedMs =
    parseTs(input.lastDetected) ?? parseTs(input.recordedAt) ?? parseTs(input.firstDetected);
  const ageDays = observedMs == null ? null : Math.max(0, (now - observedMs) / 86_400_000);

  if (
    title.includes("seed") ||
    title.includes("fixture") ||
    title.includes("synth") ||
    title.includes("demo") ||
    env.includes("fixture") ||
    env.includes("seed")
  ) {
    return {
      kind: "fixture_or_seed",
      observedAt: observedMs != null ? new Date(observedMs).toISOString() : null,
      ageDays,
    };
  }

  if (ageDays != null && ageDays > 120) {
    return {
      kind: "historical",
      observedAt: observedMs != null ? new Date(observedMs).toISOString() : null,
      ageDays,
    };
  }

  if (env === "production" || env === "global" || env === "staging" || env === "internal") {
    return {
      kind: "verified_operational",
      observedAt: observedMs != null ? new Date(observedMs).toISOString() : null,
      ageDays,
    };
  }

  return {
    kind: "unknown",
    observedAt: observedMs != null ? new Date(observedMs).toISOString() : null,
    ageDays,
  };
}

export function intelligenceProvenanceLabel(
  kind: IntelligenceProvenanceKind,
  labels: Record<IntelligenceProvenanceKind, string>,
): string {
  return labels[kind];
}
