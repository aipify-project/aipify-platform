import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  KnowledgeTranslationJobSnapshot,
  KnowledgeTranslationJobStatus,
  KnowledgeTranslationPlanSummary,
} from "./types";

type CoreCreateJobResult = {
  ok?: boolean;
  job_id?: string;
  status?: string;
  persistence?: string;
};

type CoreJobRow = {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  plan_snapshot: KnowledgeTranslationPlanSummary | Record<string, unknown>;
  units_completed?: number;
  units_failed?: number;
  units_skipped?: number;
  actual_cost_usd?: number | null;
  last_error?: string | null;
};

function asPlan(snapshot: unknown): KnowledgeTranslationPlanSummary | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const plan = snapshot as KnowledgeTranslationPlanSummary;
  if (!plan.sourceLocale || !plan.mode || !plan.scope || !Array.isArray(plan.targetLocales)) {
    return null;
  }
  return plan;
}

function mapCoreRow(row: CoreJobRow): KnowledgeTranslationJobSnapshot | null {
  const plan = asPlan(row.plan_snapshot);
  if (!plan) return null;
  return {
    jobId: row.id,
    status: row.status as KnowledgeTranslationJobStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    plan,
    completedUnits: row.units_completed ?? 0,
    failedUnits: row.units_failed ?? 0,
    skippedUnits: row.units_skipped ?? 0,
    actualCostUsd: row.actual_cost_usd ?? null,
    lastError: row.last_error ?? null,
    persistence: "core_rpc",
  };
}

/** Persist a plan via Core RPC when Staging/Prod durable store is applied. */
export async function createCoreTranslationJob(
  supabase: SupabaseClient,
  plan: KnowledgeTranslationPlanSummary,
): Promise<KnowledgeTranslationJobSnapshot | null> {
  const { data, error } = await supabase.rpc("create_platform_knowledge_translation_job", {
    p_plan: plan,
    p_idempotency_key: null,
  });
  if (error || !data || typeof data !== "object") return null;
  const result = data as CoreCreateJobResult;
  if (!result.ok || !result.job_id) return null;
  const now = new Date().toISOString();
  return {
    jobId: result.job_id,
    status: (result.status as KnowledgeTranslationJobStatus) || "pending_confirmation",
    createdAt: now,
    updatedAt: now,
    plan,
    completedUnits: 0,
    failedUnits: 0,
    skippedUnits: plan.unitsSkippedExisting,
    actualCostUsd: null,
    lastError: null,
    persistence: "core_rpc",
  };
}

export async function getCoreTranslationJob(
  supabase: SupabaseClient,
  jobId: string,
): Promise<KnowledgeTranslationJobSnapshot | null> {
  const { data, error } = await supabase.rpc("get_platform_knowledge_translation_job", {
    p_job_id: jobId,
  });
  if (error || !data || typeof data !== "object") return null;
  const payload = data as { ok?: boolean; job?: CoreJobRow };
  if (payload.ok !== true || !payload.job) return null;
  return mapCoreRow(payload.job);
}

export async function startCoreTranslationJob(
  supabase: SupabaseClient,
  jobId: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("start_platform_knowledge_translation_job", {
    p_job_id: jobId,
  });
  if (error || !data || typeof data !== "object") return false;
  return (data as { ok?: boolean }).ok === true;
}

export async function recordCoreTranslationUnit(
  supabase: SupabaseClient,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("record_platform_knowledge_translation_unit", {
    p_payload: payload,
  });
  if (error || !data || typeof data !== "object") return false;
  return (data as { ok?: boolean }).ok === true;
}

export async function listCoreTranslationJobs(
  supabase: SupabaseClient,
  limit = 200,
): Promise<KnowledgeTranslationJobSnapshot[] | null> {
  const { data, error } = await supabase.rpc("list_platform_knowledge_translation_jobs", {
    p_limit: limit,
  });
  if (error || data == null) return null;
  const rows = Array.isArray(data) ? (data as CoreJobRow[]) : [];
  return rows
    .map((row) => mapCoreRow(row))
    .filter((row): row is KnowledgeTranslationJobSnapshot => row != null);
}
