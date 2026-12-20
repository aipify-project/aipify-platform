"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import {
  buildEvolutionFilterQuery,
  HEALTH_BADGES,
  parseKnowledgeEvolutionCenter,
  WORKFLOW_BADGES,
  type EvolutionFilters,
  type KnowledgeEvolutionCenter,
  type KnowledgeEvolutionCenterLabels,
} from "@/lib/platform-knowledge-evolution";
import type { HealthStatus, KnowledgeSource, KnowledgeLocale, WorkflowStatus } from "@/lib/platform-knowledge-evolution/constants";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";
import {
  labelKompisKnowledgeVideoPanelRef,
  labelKompisKnowledgeVideoProductRef,
  listKompisKnowledgeVideoPanelRefs,
  listKompisKnowledgeVideoProductRefs,
} from "@/lib/platform-kompis-knowledge-video";
import type { KnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import { KnowledgeCsvImportDialog } from "@/components/platform/platform-knowledge-evolution/KnowledgeCsvImportDialog";

const OVERVIEW_TIMEOUT_MS = 60_000;

export type KnowledgeEvolutionFocus =
  | "overview"
  | "articles"
  | "evolution"
  | "history"
  | "full";

type KnowledgeEvolutionCenterPanelProps = {
  labels: KnowledgeEvolutionCenterLabels;
  backHref: string;
  audienceLabels?: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel?: string;
  audiencesPendingNote?: string;
  csvImportLabels?: KnowledgeCsvImportLabels;
  /** One active Knowledge Center section — avoids the long stacked page. */
  focus?: KnowledgeEvolutionFocus;
};

function OverviewCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
          <Icon className="size-4" aria-hidden />
        </span>
        <div>
          <dt className="text-xs font-medium text-slate-500">{label}</dt>
          <dd className="text-2xl font-semibold text-slate-900">{value}</dd>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${className}`}>
      {label}
    </span>
  );
}

export function KnowledgeEvolutionCenterPanel({
  labels,
  backHref,
  audienceLabels,
  audiencesGroupLabel,
  audiencesPendingNote,
  csvImportLabels,
  focus = "full",
}: KnowledgeEvolutionCenterPanelProps) {
  const showOverview = focus === "full" || focus === "overview";
  const showArticles = focus === "full" || focus === "articles";
  const showEvolution = focus === "full" || focus === "evolution";
  const showHistory = focus === "full" || focus === "history";
  const [center, setCenter] = useState<KnowledgeEvolutionCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filters, setFilters] = useState<EvolutionFilters>({});
  const [draftFilters, setDraftFilters] = useState<EvolutionFilters>({});
  const [newTitle, setNewTitle] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [csvOpen, setCsvOpen] = useState(false);
  const [selectedAudiences, setSelectedAudiences] = useState<PlatformKompisAudience[]>([]);
  const [productRefs, setProductRefs] = useState<string[]>([]);
  const [panelRefs, setPanelRefs] = useState<string[]>([]);
  const [suggestionQuery, setSuggestionQuery] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const KnowledgeIcon = AIPIFY_ICONS["nav.knowledge"].component;
  const ReviewIcon = AIPIFY_ICONS["comm.support"].component;
  const InsightIcon = AIPIFY_ICONS["sales.analytics"].component;

  const load = useCallback(async (activeFilters: EvolutionFilters) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), OVERVIEW_TIMEOUT_MS);

    setLoading(true);
    setErrorMessage(null);
    try {
      const query = buildEvolutionFilterQuery(activeFilters);
      const slim = focus !== "articles" && focus !== "full";
      const slimQuery = slim ? `${query}${query ? "&" : "?"}slim=1` : query;
      const res = await fetch(`/api/platform-knowledge-evolution/overview${slimQuery}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        setCenter(null);
        setErrorMessage(labels.errorTitle);
        return;
      }
      const parsed = parseKnowledgeEvolutionCenter(await res.json());
      if (!parsed) {
        setCenter(null);
        setErrorMessage(labels.errorTitle);
        return;
      }
      setCenter(parsed);
    } catch (error) {
      if (controller.signal.aborted) {
        setErrorMessage(labels.timedOut);
      } else {
        setErrorMessage(labels.errorTitle);
      }
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setCenter(null);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [focus, labels.errorTitle, labels.timedOut]);

  useEffect(() => {
    void load(filters);
    return () => {
      abortRef.current?.abort();
    };
  }, [filters, load]);

  const handleAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const id = String(payload.id ?? payload.article_id ?? "action");
      setBusyId(id);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, filters }),
        });
        if (res.ok) setCenter(parseKnowledgeEvolutionCenter(await res.json()));
      } finally {
        setBusyId(null);
      }
    },
    [filters]
  );

  const handleCreate = useCallback(async () => {
    if (!newTitle.trim()) return;
    setBusyId("create");
    const payload: Record<string, unknown> = {
      action: "create_article",
      title: newTitle.trim(),
      summary: newSummary.trim(),
      source: "internal_documentation",
    };
    // Never claim audience persistence until the YES-gated schema is applied.
    if (PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) {
      payload.audiences = selectedAudiences;
      payload.visibility_purposes =
        selectedAudiences.length > 0 ? ["kompis_retrieval"] : [];
      payload.product_refs = productRefs;
      payload.panel_refs = panelRefs;
    }
    await handleAction(payload);
    setNewTitle("");
    setNewSummary("");
    setSelectedAudiences([]);
    setProductRefs([]);
    setPanelRefs([]);
  }, [handleAction, newSummary, newTitle, panelRefs, productRefs, selectedAudiences]);

  if (loading && !center) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (!center) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <h1 className="text-xl font-semibold text-slate-900">{labels.errorTitle}</h1>
        <p className="text-sm text-slate-600">{errorMessage ?? labels.errorTitle}</p>
        <button
          type="button"
          className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-medium text-white"
          onClick={() => void load(filters)}
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  const { overview, analytics } = center;

  return (
    <div className={`${PlatformLayoutClasses.sectionGap} w-full`}>
      {focus === "full" ? (
        <div>
          <Link href={backHref} className="text-sm font-medium text-violet-700 hover:text-violet-800">
            ← {labels.back}
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{labels.title}</h1>
          <p className={`mt-2 ${PlatformLayoutClasses.pageSubtitle}`}>{labels.subtitle}</p>
          <p className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-sm text-slate-800">
            {center.principle}
          </p>
        </div>
      ) : null}

      {showOverview ? (
      <section>
        <h2 className="mb-4 font-semibold text-slate-900">{labels.sections.overview}</h2>
        <p className="mb-4 rounded-2xl border border-slate-100 bg-slate-50 px-5 py-4 text-sm text-slate-800">
          {center.principle}
        </p>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <OverviewCard label={labels.overview.knowledgeArticles} value={overview.knowledge_articles} icon={KnowledgeIcon} />
          <OverviewCard label={labels.overview.suggestedImprovements} value={overview.suggested_improvements} icon={InsightIcon} />
          <OverviewCard label={labels.overview.pendingReviews} value={overview.pending_reviews} icon={ReviewIcon} />
          <OverviewCard label={labels.overview.recentlyUpdated} value={overview.recently_updated} icon={KnowledgeIcon} />
          <OverviewCard label={labels.overview.knowledgeGaps} value={overview.knowledge_gaps} icon={ReviewIcon} />
          <OverviewCard label={labels.overview.learningOpportunities} value={overview.learning_opportunities} icon={InsightIcon} />
        </dl>
      </section>
      ) : null}

      {showArticles ? (
      <>
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.filters}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            <span className="text-xs text-gray-500">{labels.filters.healthStatus}</span>
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              value={draftFilters.health_status ?? ""}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  health_status: e.target.value as HealthStatus | "",
                }))
              }
            >
              <option value="">{labels.filters.allHealth}</option>
              {Object.entries(labels.healthStatuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="text-xs text-gray-500">{labels.filters.workflowStatus}</span>
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              value={draftFilters.workflow_status ?? ""}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  workflow_status: e.target.value as WorkflowStatus | "",
                }))
              }
            >
              <option value="">{labels.filters.allStatuses}</option>
              {Object.entries(labels.workflowStatuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="text-xs text-gray-500">{labels.filters.source}</span>
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              value={draftFilters.source ?? ""}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  source: e.target.value as KnowledgeSource | "",
                }))
              }
            >
              <option value="">{labels.filters.allSources}</option>
              {Object.entries(labels.sources).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="text-xs text-gray-500">{labels.filters.locale}</span>
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              value={draftFilters.locale ?? ""}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  locale: e.target.value as KnowledgeLocale | "",
                }))
              }
            >
              <option value="">{labels.filters.allLocales}</option>
              {Object.entries(labels.locales).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          onClick={() => setFilters(draftFilters)}
        >
          {labels.filters.apply}
        </button>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">{labels.sections.createArticle}</h2>
          {csvImportLabels ? (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/platform-knowledge-evolution/csv-import/template?kind=article"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                {csvImportLabels.downloadTemplate}
              </a>
              <button
                type="button"
                className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-900"
                onClick={() => setCsvOpen(true)}
              >
                {csvImportLabels.importCsv}
              </button>
            </div>
          ) : null}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder={labels.create.placeholderTitle}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
        </div>
        <textarea
          className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          rows={3}
          placeholder={labels.create.placeholderSummary}
          value={newSummary}
          onChange={(e) => setNewSummary(e.target.value)}
        />
        {audienceLabels && audiencesGroupLabel ? (
          <div className="mt-4 space-y-2">
            <PlatformKompisAudiencePicker
              labels={audienceLabels}
              selected={selectedAudiences}
              onChange={setSelectedAudiences}
              groupLabel={audiencesGroupLabel}
              disabled={!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED}
            />
            {!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED && audiencesPendingNote ? (
              <p className="text-xs text-slate-500">{audiencesPendingNote}</p>
            ) : null}
            {PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED ? (
              <div className="space-y-3">
                <fieldset>
                  <legend className="text-xs font-medium text-slate-600">
                    {labels.create.placeholderProductRefs}
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {listKompisKnowledgeVideoProductRefs().map((ref) => {
                      const active = productRefs.includes(ref);
                      return (
                        <button
                          key={ref}
                          type="button"
                          className={`inline-flex min-h-9 items-center rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ${
                            active
                              ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                              : PlatformLayoutClasses.tabIdle
                          }`}
                          aria-pressed={active}
                          onClick={() =>
                            setProductRefs((prev) =>
                              active ? prev.filter((item) => item !== ref) : [...prev, ref],
                            )
                          }
                        >
                          {labelKompisKnowledgeVideoProductRef(ref, "en")}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-xs font-medium text-slate-600">
                    {labels.create.placeholderPanelRefs}
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {listKompisKnowledgeVideoPanelRefs().map((ref) => {
                      const active = panelRefs.includes(ref);
                      return (
                        <button
                          key={ref}
                          type="button"
                          className={`inline-flex min-h-9 items-center rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ${
                            active
                              ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                              : PlatformLayoutClasses.tabIdle
                          }`}
                          aria-pressed={active}
                          onClick={() =>
                            setPanelRefs((prev) =>
                              active ? prev.filter((item) => item !== ref) : [...prev, ref],
                            )
                          }
                        >
                          {labelKompisKnowledgeVideoPanelRef(ref)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          disabled={!newTitle.trim() || busyId === "create"}
          className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          onClick={() => void handleCreate()}
        >
          {busyId === "create" ? labels.actions.applying : labels.create.submit}
        </button>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.articles}</h2>
        {center.articles.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">{labels.emptyState}</p>
        ) : (
          <div className="mt-4 space-y-4">
            {center.articles.map((article) => (
              <article key={article.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">{article.title}</h3>
                    <p className="mt-1 text-sm text-gray-600">{article.summary || "—"}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StatusPill
                        label={labels.healthStatuses[article.health_status]}
                        className={HEALTH_BADGES[article.health_status]}
                      />
                      <StatusPill
                        label={labels.workflowStatuses[article.workflow_status]}
                        className={WORKFLOW_BADGES[article.workflow_status]}
                      />
                      <span className="text-xs text-gray-500">
                        {labels.sources[article.source]} · {labels.table.healthScore}: {article.health_score}
                      </span>
                    </div>
                    {article.localizations.length > 0 && (
                      <div className="mt-3">
                        <p className="text-xs font-medium text-gray-500">{labels.sections.localizations}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {article.localizations.map((loc) => (
                            <span
                              key={loc.locale}
                              className="rounded-md bg-white px-2 py-1 text-xs text-gray-700 ring-1 ring-gray-200"
                            >
                              {labels.locales[loc.locale]}: {labels.translationStatuses[loc.translation_status]}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {article.workflow_status === "draft" && (
                      <button
                        type="button"
                        disabled={busyId === article.id}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        onClick={() =>
                          void handleAction({
                            action: "update_workflow_status",
                            article_id: article.id,
                            workflow_status: "review_required",
                          })
                        }
                      >
                        {labels.actions.submitReview}
                      </button>
                    )}
                    {article.workflow_status === "review_required" && (
                      <button
                        type="button"
                        disabled={busyId === article.id}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                        onClick={() =>
                          void handleAction({
                            action: "approve_article",
                            article_id: article.id,
                            approval_role: "knowledge_admin",
                          })
                        }
                      >
                        {labels.actions.approve}
                      </button>
                    )}
                    {article.workflow_status === "approved" && (
                      <button
                        type="button"
                        disabled={
                          busyId === article.id || !(article.audiences && article.audiences.length)
                        }
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                        onClick={() =>
                          void handleAction({
                            action: "publish_article",
                            article_id: article.id,
                            audiences: article.audiences ?? [],
                            visibility_purposes:
                              article.visibility_purposes?.length
                                ? article.visibility_purposes
                                : ["faq_display", "kompis_retrieval"],
                          })
                        }
                      >
                        {labels.actions.publish}
                      </button>
                    )}
                    {article.workflow_status !== "archived" && (
                      <button
                        type="button"
                        disabled={busyId === article.id}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        onClick={() =>
                          void handleAction({ action: "archive_article", article_id: article.id })
                        }
                      >
                        {labels.actions.archive}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      </>
      ) : null}

      {showEvolution ? (
      <>
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.gaps}</h2>
        {center.gaps.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">{labels.emptyState}</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {center.gaps.map((gap) => (
              <li key={gap.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-gray-900">{gap.topic}</p>
                  <p className="text-sm text-gray-600">{gap.message}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {labels.gapTypes[gap.gap_type]} · {labels.table.occurrences}: {gap.occurrence_count}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === gap.id}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  onClick={() => void handleAction({ action: "resolve_gap", id: gap.id })}
                >
                  {labels.actions.resolveGap}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900">{labels.sections.suggestions}</h2>
          <input
            className="min-w-[12rem] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm sm:max-w-xs"
            value={suggestionQuery}
            onChange={(event) => setSuggestionQuery(event.target.value)}
            placeholder={labels.suggestionSearch}
            aria-label={labels.suggestionSearch}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">{labels.noAutoPublishNote}</p>
        {center.suggestions.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">{labels.emptyState}</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {center.suggestions
              .filter((suggestion) => {
                const q = suggestionQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  suggestion.title.toLowerCase().includes(q) ||
                  suggestion.summary.toLowerCase().includes(q) ||
                  suggestion.status.toLowerCase().includes(q) ||
                  suggestion.suggestion_type.toLowerCase().includes(q)
                );
              })
              .map((suggestion) => (
              <li key={suggestion.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900">{suggestion.title}</p>
                  <p className="text-sm text-gray-600">{suggestion.summary}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {labels.suggestionTypes[suggestion.suggestion_type]} · {suggestion.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === suggestion.id || suggestion.status === "accepted"}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                    onClick={() =>
                      void handleAction({ action: "accept_suggestion", id: suggestion.id })
                    }
                  >
                    {labels.actions.accept}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.recommendations}</h2>
        {center.recommendations.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">{labels.emptyState}</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {center.recommendations.map((rec) => (
              <li key={rec.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-gray-900">{rec.message}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {labels.table.priority}: {rec.priority}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    onClick={() => void handleAction({ action: "accept_recommendation", id: rec.id })}
                  >
                    {labels.actions.accept}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    onClick={() => void handleAction({ action: "decline_recommendation", id: rec.id })}
                  >
                    {labels.actions.decline}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.analytics}</h2>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium text-gray-700">{labels.analytics.mostViewed}</h3>
            <ul className="mt-2 space-y-1 text-sm text-gray-600">
              {analytics.most_viewed.map((entry, i) => (
                <li key={i}>
                  {entry.title} — {entry.views} {labels.table.views.toLowerCase()}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-700">{labels.analytics.highestRated}</h3>
            <ul className="mt-2 space-y-1 text-sm text-gray-600">
              {analytics.highest_rated.map((entry, i) => (
                <li key={i}>
                  {entry.title} — {entry.rating?.toFixed(1)} {labels.table.rating.toLowerCase()}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-700">{labels.analytics.lowestRated}</h3>
            <ul className="mt-2 space-y-1 text-sm text-gray-600">
              {analytics.lowest_rated.map((entry, i) => (
                <li key={i}>
                  {entry.title} — {entry.rating?.toFixed(1)} {labels.table.rating.toLowerCase()}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-700">{labels.analytics.mostRequested}</h3>
            <ul className="mt-2 space-y-1 text-sm text-gray-600">
              {analytics.most_requested_topics.map((entry, i) => (
                <li key={i}>
                  {entry.topic} — {entry.count}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-sm text-gray-600">
          {labels.analytics.resolutionContribution}: {analytics.resolution_contribution_rate}%
        </p>
      </section>
      </>
      ) : null}

      {showHistory ? (
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-gray-900">{labels.sections.audit}</h2>
        {center.audit.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">{labels.emptyState}</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {center.audit.map((entry) => (
              <li key={entry.id} className="py-3">
                <p className="text-sm text-gray-900">{entry.summary}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {new Date(entry.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      ) : null}

      {csvImportLabels ? (
        <KnowledgeCsvImportDialog
          kind="article"
          labels={csvImportLabels}
          open={csvOpen}
          onClose={() => setCsvOpen(false)}
          onImported={() => void load(filters)}
        />
      ) : null}
    </div>
  );
}
