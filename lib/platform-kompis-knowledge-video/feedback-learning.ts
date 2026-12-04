import { createHash } from "node:crypto";
import { gateTextForGlobalLearning } from "./privacy-gate";
import { mayAutoPublishKnowledgeImprovement } from "./learning-policy";

export const KOMPIS_FEEDBACK_OUTCOMES = [
  "thumbs_up",
  "thumbs_down",
  "knowledge_gap",
  "wrong_source",
  "tool_error",
  "abandon",
  "unknown_outcome",
] as const;

export type KompisFeedbackOutcome = (typeof KOMPIS_FEEDBACK_OUTCOMES)[number];

export type KompisFeedbackLearningSignal = {
  outcome: KompisFeedbackOutcome;
  locale: string;
  workspace: string;
  productRef: string | null;
  panelRef: string | null;
  category: string | null;
  sourceVersion: string | null;
  /** Anonymized / privacy-gated question fragment only. */
  questionFingerprint: string;
  questionCleaned: string | null;
  occurredAt: string;
  explicitResolutionConfirmed: boolean;
  /** Semantic group key — never merges across product/role/tenant rules. */
  groupKey: string;
  dedupeKey: string;
};

function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

/**
 * Build a minimal learning signal. Absence of complaint is never treated as resolved.
 * Cross-language grouping uses normalized text + scope — never collapses different product/role/tenant.
 */
export function buildKompisFeedbackLearningSignal(input: {
  outcome: KompisFeedbackOutcome;
  locale: string;
  workspace: string;
  productRef?: string | null;
  panelRef?: string | null;
  category?: string | null;
  sourceVersion?: string | null;
  questionRaw?: string | null;
  occurredAt?: string;
  explicitResolutionConfirmed?: boolean;
  retryOfDedupeKey?: string | null;
}):
  | { ok: true; signal: KompisFeedbackLearningSignal }
  | { ok: false; reason: string } {
  if (!(KOMPIS_FEEDBACK_OUTCOMES as readonly string[]).includes(input.outcome)) {
    return { ok: false, reason: "invalid_outcome" };
  }

  let questionCleaned: string | null = null;
  let questionFingerprint = "empty";
  if (input.questionRaw && input.questionRaw.trim()) {
    const gated = gateTextForGlobalLearning(input.questionRaw);
    if (!gated.ok) return { ok: false, reason: `privacy_${gated.reason}` };
    questionCleaned = gated.cleaned;
    questionFingerprint = fingerprint(normalizeQuestion(gated.cleaned));
  }

  const scopeParts = [
    input.workspace,
    input.productRef ?? "",
    input.panelRef ?? "",
    input.category ?? "",
  ].join("|");
  const groupKey = fingerprint(`${normalizeQuestion(questionCleaned ?? "")}|${scopeParts}`);
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const dedupeKey =
    input.retryOfDedupeKey?.trim() ||
    fingerprint(`${groupKey}|${input.outcome}|${occurredAt.slice(0, 16)}`);

  return {
    ok: true,
    signal: {
      outcome: input.outcome,
      locale: input.locale,
      workspace: input.workspace,
      productRef: input.productRef ?? null,
      panelRef: input.panelRef ?? null,
      category: input.category ?? null,
      sourceVersion: input.sourceVersion ?? null,
      questionFingerprint,
      questionCleaned,
      occurredAt,
      explicitResolutionConfirmed: input.explicitResolutionConfirmed === true,
      groupKey,
      dedupeKey,
    },
  };
}

export function feedbackMayCreateSuggestion(
  signal: KompisFeedbackLearningSignal,
): boolean {
  if (mayAutoPublishKnowledgeImprovement()) return false;
  return (
    signal.outcome === "thumbs_down" ||
    signal.outcome === "knowledge_gap" ||
    signal.outcome === "wrong_source"
  );
}

export type KompisImprovementSuggestionDraft = {
  kind: "faq_improvement" | "documentation_change" | "product_improvement" | "relevant_video";
  status: "draft";
  anonymizedProblem: string;
  independentEventCount: number;
  locales: string[];
  scope: {
    workspace: string;
    productRef: string | null;
    panelRef: string | null;
  };
  proposedAnswer: string | null;
  reason: string;
  requiresHumanApproval: true;
  autoPublish: false;
};

export function draftSuggestionFromGroupedSignals(
  signals: readonly KompisFeedbackLearningSignal[],
  kind: KompisImprovementSuggestionDraft["kind"] = "faq_improvement",
): KompisImprovementSuggestionDraft | null {
  if (signals.length === 0) return null;
  const first = signals[0]!;
  if (!signals.every((s) => s.groupKey === first.groupKey)) return null;
  const unique = new Map<string, KompisFeedbackLearningSignal>();
  for (const signal of signals) unique.set(signal.dedupeKey, signal);
  if (![...unique.values()].some(feedbackMayCreateSuggestion)) return null;

  return {
    kind,
    status: "draft",
    anonymizedProblem: first.questionCleaned ?? first.questionFingerprint,
    independentEventCount: unique.size,
    locales: [...new Set([...unique.values()].map((s) => s.locale))],
    scope: {
      workspace: first.workspace,
      productRef: first.productRef,
      panelRef: first.panelRef,
    },
    proposedAnswer: null,
    reason: "Grouped negative / gap feedback awaiting human review.",
    requiresHumanApproval: true,
    autoPublish: false,
  };
}
