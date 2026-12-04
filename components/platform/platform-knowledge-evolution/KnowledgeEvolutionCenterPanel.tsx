"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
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

const OVERVIEW_TIMEOUT_MS = 20_000;

type KnowledgeEvolutionCenterPanelProps = {
  labels: KnowledgeEvolutionCenterLabels;
  backHref: string;
  audienceLabels?: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel?: string;
  audiencesPendingNote?: string;
};

function OverviewCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-2 text-2xl font-semibold text-gray-900">{value}</dd>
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
}: KnowledgeEvolutionCenterPanelProps) {
  const [center, setCenter] = useState<KnowledgeEvolutionCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filters, setFilters] = useState<EvolutionFilters>({});
  const [draftFilters, setDraftFilters] = useState<EvolutionFilters>({});
  const [newTitle, setNewTitle] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [selectedAudiences, setSelectedAudiences] = useState<PlatformKompisAudience[]>([]);
  const [productRefsText, setProductRefsText] = useState("");
  const [panelRefsText, setPanelRefsText] = useState("");
  const [suggestionQuery, setSuggestionQuery] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const parseRefList = (value: string): string[] =>
    value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

  const load = useCallback(async (activeFilters: EvolutionFilters) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), OVERVIEW_TIMEOUT_MS);

    setLoading(true);
    setErrorMessage(null);
    try {
      const query = buildEvolutionFilterQuery(activeFilters);
      const res = await fetch(`/api/platform-knowledge-evolution/overview${query}`, {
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
  }, [labels.errorTitle, labels.timedOut]);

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
      payload.product_refs = parseRefList(productRefsText);
      payload.panel_refs = parseRefList(panelRefsText);
    }
    await handleAction(payload);
    setNewTitle("");
    setNewSummary("");
    setSelectedAudiences([]);
    setProductRefsText("");
    setPanelRefsText("");
  }, [handleAction, newSummary, newTitle, panelRefsText, productRefsText, selectedAudiences]);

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
    <div className="mx-auto max-w-6xl space-y-8 p-6">
      <div>
        <Link href={backHref} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
          ← {labels.back}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 max-w-3xl text-gray-600">{labels.subtitle}</p>
        <p className="mt-4 rounded-2xl border border-gray-100 bg-gray-50 px-5 py-4 text-sm text-gray-800">
          {center.principle}
        </p>
      </div>

      <section>
        <h2 className="mb-4 font-semibold text-gray-900">{labels.sections.overview}</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <OverviewCard label={labels.overview.knowledgeArticles} value={overview.knowledge_articles} />
          <OverviewCard label={labels.overview.suggestedImprovements} value={overview.suggested_improvements} />
          <OverviewCard label={labels.overview.pendingReviews} value={overview.pending_reviews} />
          <OverviewCard label={labels.overview.recentlyUpdated} value={overview.recently_updated} />
          <OverviewCard label={labels.overview.knowledgeGaps} value={overview.knowledge_gaps} />
          <OverviewCard label={labels.overview.learningOpportunities} value={overview.learning_opportunities} />
        </dl>
      </section>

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
        <h2 className="font-semibold text-gray-900">{labels.sections.createArticle}</h2>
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
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  placeholder={labels.create.placeholderProductRefs}
                  value={productRefsText}
                  onChange={(event) => setProductRefsText(event.target.value)}
                />
                <input
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  placeholder={labels.create.placeholderPanelRefs}
                  value={panelRefsText}
                  onChange={(event) => setPanelRefsText(event.target.value)}
                />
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
                        disabled={busyId === article.id}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                        onClick={() =>
                          void handleAction({ action: "publish_article", article_id: article.id })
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
                  {entry.event_type} · {new Date(entry.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
