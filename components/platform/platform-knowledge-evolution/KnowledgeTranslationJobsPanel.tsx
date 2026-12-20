"use client";

import { useCallback, useEffect, useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import type { KnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";
import type { KnowledgeTranslationJobSnapshot } from "@/lib/platform-knowledge-translation/types";

type KnowledgeTranslationJobsPanelProps = {
  labels: KnowledgeTranslationLabels;
};

function statusLabel(
  labels: KnowledgeTranslationLabels,
  status: KnowledgeTranslationJobSnapshot["status"],
): string {
  switch (status) {
    case "pending_confirmation":
      return labels.statusPending;
    case "queued":
      return labels.statusQueued;
    case "running":
      return labels.statusRunning;
    case "paused":
      return labels.statusPaused;
    case "cancelled":
      return labels.statusCancelled;
    case "completed":
      return labels.statusCompleted;
    case "failed":
      return labels.statusFailed;
    default:
      return labels.statusFailed;
  }
}

export function KnowledgeTranslationJobsPanel({ labels }: KnowledgeTranslationJobsPanelProps) {
  const JobsIcon = AIPIFY_ICONS["nav.language"].component;
  const StatusIcon = AIPIFY_ICONS["action.info"].component;
  const [jobs, setJobs] = useState<KnowledgeTranslationJobSnapshot[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resumeMessage, setResumeMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/platform-knowledge-evolution/translation/jobs", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        jobs?: KnowledgeTranslationJobSnapshot[];
        note?: string;
        error?: string;
      };
      if (!res.ok) {
        setJobs([]);
        setError(json.error || "jobs_failed");
        return;
      }
      setJobs(json.jobs ?? []);
      setNote(json.note ?? labels.jobsPersistenceNote);
    } catch {
      setError("jobs_failed");
    }
  }, [labels.jobsPersistenceNote]);

  const resumeJob = useCallback(
    async (jobId: string) => {
      setBusyId(jobId);
      setResumeMessage(null);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/translation/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            confirm: "start_translation_job",
            job_id: jobId,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          counts?: { completed?: number };
        };
        if (!res.ok) {
          setResumeMessage(
            json.error === "paid_translation_not_armed" || json.error === "pricing_unavailable"
              ? labels.startBlockedPricing
              : json.error === "worker_unavailable"
                ? labels.startBlockedWorker
                : json.error === "job_not_found"
                  ? labels.startBlockedJob
                  : labels.startBlockedPricing,
          );
          return;
        }
        setResumeMessage(
          labels.startDraftsSaved.replace("{count}", String(json.counts?.completed ?? 0)),
        );
        await load();
      } catch {
        setResumeMessage(labels.startBlockedPricing);
      } finally {
        setBusyId(null);
      }
    },
    [labels, load],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className={`${PlatformLayoutClasses.card} space-y-4`}>
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
          <JobsIcon className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">{labels.jobsTab}</h2>
          <p className="text-sm text-slate-600">{labels.dialogSubtitle}</p>
        </div>
      </div>
      {note ? <p className="text-xs text-amber-800">{note}</p> : null}
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {resumeMessage ? <p className="text-sm text-amber-800">{resumeMessage}</p> : null}
      {jobs.length === 0 ? (
        <p className="text-sm text-slate-500">{labels.jobsEmpty}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {jobs.map((job) => (
            <li key={job.jobId} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800 ring-1 ring-slate-200">
                <StatusIcon className="size-3.5" aria-hidden />
                {statusLabel(labels, job.status)}
              </span>
              <span className="text-slate-700">
                {labels.unitsToTranslate}: {job.plan.unitsToTranslate}
              </span>
              <span className="text-slate-500">
                {job.plan.targetLocales.join(", ")} · {job.persistence}
              </span>
              {job.status === "pending_confirmation" ||
              job.status === "queued" ||
              job.status === "failed" ||
              job.status === "paused" ? (
                <button
                  type="button"
                  disabled={busyId === job.jobId}
                  className="rounded-lg border border-emerald-600 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-900 disabled:opacity-50"
                  onClick={() => void resumeJob(job.jobId)}
                >
                  {labels.resumeJob}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
