/** Platform Knowledge → Kompis translation job contracts (Agent 5). */

export const KNOWLEDGE_TRANSLATION_SOURCE_LOCALE = "no" as const;

export const KNOWLEDGE_TRANSLATION_MODES = [
  "missing_only",
  "refresh_outdated_as_draft",
  "retry_failed",
] as const;

export type KnowledgeTranslationMode = (typeof KNOWLEDGE_TRANSLATION_MODES)[number];

export const KNOWLEDGE_TRANSLATION_SCOPES = [
  "all_articles",
  "selected_articles",
  "selected_categories_articles",
  "all_faq",
  "selected_faq",
] as const;

export type KnowledgeTranslationScope = (typeof KNOWLEDGE_TRANSLATION_SCOPES)[number];

export const KNOWLEDGE_TRANSLATION_UNIT_STATUSES = [
  "queued",
  "translating",
  "validating",
  "saved_draft",
  "skipped",
  "conflict",
  "failed",
  "paused",
  "cancelled",
  "completed",
] as const;

export type KnowledgeTranslationUnitStatus =
  (typeof KNOWLEDGE_TRANSLATION_UNIT_STATUSES)[number];

export const KNOWLEDGE_TRANSLATION_JOB_STATUSES = [
  "pending_confirmation",
  "queued",
  "running",
  "paused",
  "cancelled",
  "completed",
  "failed",
] as const;

export type KnowledgeTranslationJobStatus =
  (typeof KNOWLEDGE_TRANSLATION_JOB_STATUSES)[number];

export type KnowledgeTranslationContentKind = "article" | "faq";

export type KnowledgeTranslationUnitPlan = {
  kind: KnowledgeTranslationContentKind;
  identityKey: string;
  sourceArticleId: string;
  sourceExternalId: string;
  sourceLocale: string;
  sourceRevision: string;
  targetLocale: string;
  action: "translate" | "skip_existing" | "refresh_outdated" | "retry_failed";
  estimatedInputChars: number;
};

export type KnowledgeTranslationCostEstimate = {
  currency: "USD";
  /** Null when authoritative pricing is unavailable — start must be blocked. */
  estimatedTotal: number | null;
  estimatedUnits: number;
  estimatedInputChars: number;
  basis: string;
  uncertaintyNote: string;
  pricingAvailable: boolean;
};

export type KnowledgeTranslationPlanSummary = {
  sourceLocale: string;
  mode: KnowledgeTranslationMode;
  scope: KnowledgeTranslationScope;
  uniqueSourceCount: number;
  targetLocales: string[];
  unitsToTranslate: number;
  unitsSkippedExisting: number;
  unitsOutdated: number;
  unitsConflict: number;
  cost: KnowledgeTranslationCostEstimate;
  units: KnowledgeTranslationUnitPlan[];
};

export type KnowledgeTranslationJobSnapshot = {
  jobId: string;
  status: KnowledgeTranslationJobStatus;
  createdAt: string;
  updatedAt: string;
  plan: KnowledgeTranslationPlanSummary;
  completedUnits: number;
  failedUnits: number;
  skippedUnits: number;
  actualCostUsd: number | null;
  lastError: string | null;
  persistence: "memory_dev" | "core_rpc";
};
