"use client";

import { useMemo, useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { KnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";
import type {
  KnowledgeTranslationMode,
  KnowledgeTranslationPlanSummary,
  KnowledgeTranslationScope,
} from "@/lib/platform-knowledge-translation/types";

type LocaleOption = {
  id: string;
  label: string;
  flagSrc: string | null;
  /** Honest provider readiness — never silently omit unsupported locales. */
  translationReadiness?: "ready" | "provider_unsupported" | "inactive";
};

type KnowledgeTranslationPlanDialogProps = {
  open: boolean;
  kind: "article" | "faq";
  labels: KnowledgeTranslationLabels;
  localeOptions: readonly LocaleOption[];
  sourceLocale: string;
  sourceLocaleLabel: string;
  selectedIds: readonly string[];
  onClose: () => void;
};

type PlanResponse = {
  ok?: boolean;
  plan?: KnowledgeTranslationPlanSummary & { unitsTruncated?: boolean };
  job?: { jobId: string } | null;
  error?: string;
};

export function KnowledgeTranslationPlanDialog({
  open,
  kind,
  labels,
  localeOptions,
  sourceLocale,
  sourceLocaleLabel,
  selectedIds,
  onClose,
}: KnowledgeTranslationPlanDialogProps) {
  const LanguageIcon = AIPIFY_ICONS["nav.language"].component;
  const source = sourceLocale.trim().toLowerCase();
  const targetOptions = useMemo(
    () => localeOptions.filter((locale) => !source || locale.id !== source),
    [localeOptions, source],
  );
  const defaultTargets = useMemo(
    () =>
      targetOptions
        .filter((locale) => locale.translationReadiness !== "inactive")
        .map((locale) => locale.id),
    [targetOptions],
  );
  const [targets, setTargets] = useState<string[]>(defaultTargets);
  const [mode, setMode] = useState<KnowledgeTranslationMode>("missing_only");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanResponse["plan"] | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [startMessage, setStartMessage] = useState<string | null>(null);

  const scope: KnowledgeTranslationScope =
    kind === "faq" ? "selected_faq" : "selected_articles";

  if (!open) return null;

  async function runPlan() {
    setBusy(true);
    setError(null);
    setStartMessage(null);
    try {
      const res = await fetch("/api/platform-knowledge-evolution/translation/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          mode,
          target_locales: targets,
          selected_ids: selectedIds,
          ...(source ? { source_locale: source } : {}),
          create_job: true,
        }),
      });
      const json = (await res.json()) as PlanResponse;
      if (!res.ok || !json.plan) {
        setPlan(null);
        setJobId(null);
        setError(
          json.error === "selection_required"
            ? labels.selectionRequired
            : json.error || "plan_failed",
        );
        return;
      }
      setPlan(json.plan);
      setJobId(json.job?.jobId ?? null);
    } catch {
      setError("plan_failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirmStart(jobId: string | undefined) {
    if (!jobId) return;
    setBusy(true);
    setStartMessage(null);
    try {
      let saved = 0;
      let mock = false;
      let remaining = 1;
      const excludeKeys = new Set<string>();
      for (let attempt = 0; attempt < 40 && remaining > 0; attempt += 1) {
        const res = await fetch("/api/platform-knowledge-evolution/translation/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            confirm: "start_translation_job",
            job_id: jobId,
            exclude_unit_keys: [...excludeKeys],
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          note?: string;
          mock?: boolean;
          counts?: { completed?: number; failed?: number; skipped?: number; remaining?: number };
          results?: Array<{ identityKey?: string; targetLocale?: string; status?: string }>;
        };
        if (!res.ok) {
          setStartMessage(
            json.error === "pricing_unavailable" || json.error === "paid_translation_not_armed"
              ? labels.startBlockedPricing
              : json.error === "empty_plan"
                ? labels.startBlockedEmpty
                :             json.error === "job_not_found"
                  ? labels.startBlockedJob
                  : json.error === "worker_unavailable"
                    ? labels.startBlockedWorker
                    : json.note || labels.startBlockedPricing,
          );
          return;
        }
        saved += json.counts?.completed ?? 0;
        mock = mock || json.mock === true;
        remaining = json.counts?.remaining ?? 0;
        for (const row of json.results ?? []) {
          if (
            (row.status === "failed" || row.status === "conflict") &&
            row.identityKey &&
            row.targetLocale
          ) {
            excludeKeys.add(`${row.identityKey}::${row.targetLocale}`.toLowerCase());
          }
        }
      }
      setStartMessage(
        `${labels.startDraftsSaved.replace("{count}", String(saved))}${
          mock ? ` ${labels.startMockNote}` : ""
        }`,
      );
    } catch {
      setStartMessage(labels.startBlockedPricing);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="knowledge-translation-title"
        className="w-full max-w-3xl rounded-2xl bg-white p-5 shadow-xl ring-1 ring-slate-200"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
              <LanguageIcon className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="knowledge-translation-title" className="text-lg font-semibold text-slate-900">
                {labels.dialogTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{labels.dialogSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
            onClick={onClose}
          >
            {labels.cancel}
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-700">
          {labels.sourceLanguage}:{" "}
          <strong>{sourceLocaleLabel || labels.sourceFromSelectedRecords}</strong>
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {labels.scopeLabel}:{" "}
          {kind === "article" ? labels.scopeSelectedArticles : labels.scopeSelectedFaq}
          {selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
        </p>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-slate-800">{labels.targetLanguages}</p>
            <button
              type="button"
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
              onClick={() => setTargets(defaultTargets)}
            >
              {labels.selectAll}
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
              onClick={() => setTargets([])}
            >
              {labels.clearAll}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {targetOptions.map((locale) => {
              const selected = targets.includes(locale.id);
              const unsupported = locale.translationReadiness === "provider_unsupported";
              return (
                <button
                  key={locale.id}
                  type="button"
                  aria-pressed={selected}
                  title={unsupported ? labels.providerUnsupported : undefined}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${
                    selected
                      ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                      : "bg-white text-slate-700 ring-slate-200"
                  }`}
                  onClick={() =>
                    setTargets((prev) =>
                      selected
                        ? prev.filter((id) => id !== locale.id)
                        : [...prev, locale.id],
                    )
                  }
                >
                  {locale.flagSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={locale.flagSrc} alt="" className="h-4 w-6 rounded-sm object-cover" />
                  ) : null}
                  {locale.label}
                  {unsupported ? (
                    <span className="text-[10px] font-normal text-amber-800">· readiness</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <label className="mt-4 block text-sm font-medium text-slate-800">
          {labels.modeLabel}
          <select
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            value={mode}
            onChange={(event) => setMode(event.target.value as KnowledgeTranslationMode)}
          >
            <option value="missing_only">{labels.modeMissingOnly}</option>
            <option value="refresh_outdated_as_draft">{labels.modeRefreshOutdated}</option>
            <option value="retry_failed">{labels.modeRetryFailed}</option>
          </select>
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || targets.length === 0 || selectedIds.length === 0}
            className="inline-flex h-9 items-center rounded-lg bg-violet-700 px-3 text-xs font-medium text-white disabled:opacity-50"
            onClick={() => void runPlan()}
          >
            {labels.dialogTitle}
          </button>
        </div>

        {selectedIds.length === 0 ? (
          <p className="mt-3 text-sm text-amber-800">{labels.selectionRequired}</p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
        {startMessage ? <p className="mt-3 text-sm text-amber-800">{startMessage}</p> : null}

        {plan ? (
          <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <p>
              {labels.uniqueSources}: <strong>{plan.uniqueSourceCount}</strong>
            </p>
            <p>
              {labels.unitsToTranslate}: <strong>{plan.unitsToTranslate}</strong>
            </p>
            <p>
              {labels.unitsSkipped}: <strong>{plan.unitsSkippedExisting}</strong>
            </p>
            <p>
              {labels.unitsOutdated}: <strong>{plan.unitsOutdated}</strong>
            </p>
            <p>
              {labels.unitsConflict}: <strong>{plan.unitsConflict}</strong>
            </p>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <p className="font-medium">{labels.costTitle}</p>
              <p className="mt-1">
                {plan.cost.pricingAvailable && plan.cost.estimatedTotal != null
                  ? labels.costEstimate.replace(
                      "{amount}",
                      plan.cost.estimatedTotal.toFixed(4),
                    )
                  : labels.costUnavailable}
              </p>
              <p className="mt-1 text-amber-900/80">{plan.cost.basis}</p>
            </div>
            <button
              type="button"
              disabled={busy || plan.unitsToTranslate === 0 || !jobId}
              className="inline-flex h-9 items-center rounded-lg border border-emerald-600 bg-emerald-50 px-3 text-xs font-medium text-emerald-900 outline outline-1 outline-emerald-500 disabled:opacity-50"
              onClick={() => void confirmStart(jobId ?? undefined)}
            >
              {labels.confirmStart}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
