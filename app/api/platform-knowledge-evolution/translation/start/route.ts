import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assertPaidTranslationStartAllowed } from "@/lib/platform-knowledge-translation";
import {
  getCoreTranslationJob,
  listCoreTranslationJobs,
  recordCoreTranslationUnit,
  startCoreTranslationJob,
} from "@/lib/platform-knowledge-translation/core-job-store";
import {
  executeKnowledgeTranslationJob,
  isKnowledgeTranslationMockAllowed,
} from "@/lib/platform-knowledge-translation/execute-job";
import {
  getMemoryTranslationJob,
  updateMemoryTranslationJob,
} from "@/lib/platform-knowledge-translation/job-store";
import { isKnowledgeTranslationPaidArmed } from "@/lib/platform-knowledge-translation/provider";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    if (body.confirm !== "start_translation_job") {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
    }

    const jobId = typeof body.job_id === "string" ? body.job_id : "";
    const durableJob = jobId ? await getCoreTranslationJob(supabase, jobId) : null;
    const coreJobs = durableJob ? null : await listCoreTranslationJobs(supabase);
    const job =
      durableJob ??
      coreJobs?.find((row) => row.jobId === jobId) ??
      getMemoryTranslationJob(jobId);
    if (!job) return NextResponse.json({ error: "job_not_found" }, { status: 404 });

    const mockAllowed = isKnowledgeTranslationMockAllowed();
    const paidArmed = isKnowledgeTranslationPaidArmed();
    if (!mockAllowed && !paidArmed) {
      const paid = assertPaidTranslationStartAllowed(job.plan.cost);
      return NextResponse.json(
        {
          error: paid.ok ? "paid_translation_not_armed" : paid.code,
          jobId: job.jobId,
          persistence: job.persistence,
          note: "Translation drafts stay blocked until a scoped FAQ/article translation YES is armed. The earlier document proof is not reused.",
        },
        { status: 403 },
      );
    }

    if (job.persistence === "core_rpc") {
      const started = await startCoreTranslationJob(supabase, job.jobId);
      if (!started) {
        return NextResponse.json(
          {
            error: "worker_unavailable",
            jobId: job.jobId,
            persistence: job.persistence,
            note: "Durable translation start is not available until the Staging worker RPCs are applied.",
          },
          { status: 503 },
        );
      }
    }

    const excludeKeys = Array.isArray(body.exclude_unit_keys)
      ? body.exclude_unit_keys.filter((value): value is string => typeof value === "string")
      : [];
    const executed = await executeKnowledgeTranslationJob({
      supabase,
      job,
      mode: mockAllowed && !paidArmed ? "mock" : "provider",
      excludeKeys,
    });

    if (job.persistence === "core_rpc") {
      for (const unit of executed.results) {
        const planned = job.plan.units.find(
          (row) =>
            row.identityKey === unit.identityKey && row.targetLocale === unit.targetLocale,
        );
        await recordCoreTranslationUnit(supabase, {
          job_id: job.jobId,
          kind: planned?.kind ?? "article",
          identity_key: unit.identityKey,
          source_article_id: planned?.sourceArticleId ?? null,
          source_external_id: planned?.sourceExternalId ?? unit.identityKey,
          source_locale: planned?.sourceLocale ?? job.plan.sourceLocale,
          source_revision: planned?.sourceRevision ?? "",
          target_locale: unit.targetLocale,
          action: planned?.action ?? "translate",
          status: unit.status,
          draft_article_id: unit.draftArticleId ?? null,
          last_error: unit.error ?? null,
        });
      }
    }

    if (job.persistence === "memory_dev") {
      updateMemoryTranslationJob(job.jobId, {
        status: executed.failed > 0 && executed.completed === 0 ? "failed" : "completed",
        completedUnits: executed.completed,
        failedUnits: executed.failed,
        skippedUnits: executed.skipped,
      });
    }

    const persistedJob =
      job.persistence === "core_rpc" ? await getCoreTranslationJob(supabase, job.jobId) : null;

    return NextResponse.json({
      ok: executed.failed === 0,
      jobId: job.jobId,
      persistence: persistedJob?.persistence ?? job.persistence,
      persistedStatus: persistedJob?.status ?? null,
      persistedCompletedUnits: persistedJob?.completedUnits ?? null,
      mock: mockAllowed && !paidArmed,
      neverAutoPublish: true,
      counts: {
        completed: executed.completed,
        failed: executed.failed,
        skipped: executed.skipped,
        remaining: executed.remaining,
      },
      results: executed.results,
    });
  } catch {
    return NextResponse.json({ error: "start_failed" }, { status: 500 });
  }
}
