import "server-only";
import { randomUUID } from "node:crypto";
import type {
  KnowledgeTranslationJobSnapshot,
  KnowledgeTranslationPlanSummary,
} from "./types";

/**
 * Process-local job registry used until Core durable RPCs are YES-applied.
 * Not a Production mass-run store — persistence="memory_dev".
 */
const JOBS = new Map<string, KnowledgeTranslationJobSnapshot>();

export function createMemoryTranslationJob(
  plan: KnowledgeTranslationPlanSummary,
): KnowledgeTranslationJobSnapshot {
  const now = new Date().toISOString();
  const job: KnowledgeTranslationJobSnapshot = {
    jobId: randomUUID(),
    status: "pending_confirmation",
    createdAt: now,
    updatedAt: now,
    plan,
    completedUnits: 0,
    failedUnits: 0,
    skippedUnits: plan.unitsSkippedExisting,
    actualCostUsd: null,
    lastError: null,
    persistence: "memory_dev",
  };
  JOBS.set(job.jobId, job);
  return job;
}

export function getMemoryTranslationJob(
  jobId: string,
): KnowledgeTranslationJobSnapshot | null {
  return JOBS.get(jobId) ?? null;
}

export function listMemoryTranslationJobs(): KnowledgeTranslationJobSnapshot[] {
  return [...JOBS.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateMemoryTranslationJob(
  jobId: string,
  patch: Partial<KnowledgeTranslationJobSnapshot>,
): KnowledgeTranslationJobSnapshot | null {
  const current = JOBS.get(jobId);
  if (!current) return null;
  const next: KnowledgeTranslationJobSnapshot = {
    ...current,
    ...patch,
    jobId: current.jobId,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
    plan: patch.plan ?? current.plan,
    persistence: current.persistence,
  };
  JOBS.set(jobId, next);
  return next;
}
