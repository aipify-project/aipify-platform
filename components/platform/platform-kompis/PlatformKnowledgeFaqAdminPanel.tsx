"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { PlatformKnowledgeFaqAdminLabels } from "@/lib/platform-kompis/faq-admin-labels";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";
import {
  parseKnowledgeEvolutionCenter,
  type KnowledgeArticle,
  type KnowledgeEvolutionCenterLabels,
} from "@/lib/platform-knowledge-evolution";
import type { KnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import { KnowledgeCsvImportDialog } from "@/components/platform/platform-knowledge-evolution/KnowledgeCsvImportDialog";

const OVERVIEW_TIMEOUT_MS = 20_000;
const PAGE_SIZE = 12;

type PlatformKnowledgeFaqAdminPanelProps = {
  labels: PlatformKnowledgeFaqAdminLabels;
  evolutionLabels: KnowledgeEvolutionCenterLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  audiencesPendingNote?: string;
  csvImportLabels: KnowledgeCsvImportLabels;
};

type EditorState = {
  articleId: string | null;
  question: string;
  answer: string;
  audiences: PlatformKompisAudience[];
  workflowStatus: KnowledgeArticle["workflow_status"] | "new";
};

function emptyEditor(): EditorState {
  return {
    articleId: null,
    question: "",
    answer: "",
    audiences: [],
    workflowStatus: "new",
  };
}

export function PlatformKnowledgeFaqAdminPanel({
  labels,
  evolutionLabels,
  audienceLabels,
  audiencesGroupLabel,
  audiencesPendingNote,
  csvImportLabels,
}: PlatformKnowledgeFaqAdminPanelProps) {
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | "general">("all");
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<EditorState>(emptyEditor());
  const [csvOpen, setCsvOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const HelpIcon = AIPIFY_ICONS["comm.support"].component;

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), OVERVIEW_TIMEOUT_MS);
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/platform-knowledge-evolution/overview", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        setArticles([]);
        setErrorMessage(labels.errorTitle);
        return;
      }
      const parsed = parseKnowledgeEvolutionCenter(await res.json());
      if (!parsed) {
        setArticles([]);
        setErrorMessage(labels.errorTitle);
        return;
      }
      setArticles(parsed.articles);
    } catch (error) {
      if (controller.signal.aborted) {
        setErrorMessage(labels.timedOut);
      } else {
        setErrorMessage(labels.errorTitle);
      }
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setArticles([]);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) setLoading(false);
    }
  }, [labels.errorTitle, labels.timedOut]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((article) => {
      if (category === "general" && article.source !== "internal_documentation") return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.slug.toLowerCase().includes(q)
      );
    });
  }, [articles, category, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    if (page > pageCount - 1) setPage(0);
  }, [page, pageCount]);

  const selectArticle = useCallback((article: KnowledgeArticle) => {
    setEditor({
      articleId: article.id,
      question: article.title,
      answer: article.summary,
      audiences: [],
      workflowStatus: article.workflow_status,
    });
  }, []);

  const runAction = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const parsed = parseKnowledgeEvolutionCenter(await res.json());
          if (parsed) setArticles(parsed.articles);
        }
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const saveDraft = useCallback(async () => {
    if (!editor.question.trim()) return;
    if (editor.articleId) {
      // Existing articles: workflow actions only until dedicated FAQ update RPC ships.
      return;
    }
    const payload: Record<string, unknown> = {
      action: "create_article",
      title: editor.question.trim(),
      summary: editor.answer.trim(),
      source: "internal_documentation",
    };
    if (PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) {
      payload.audiences = editor.audiences;
      payload.visibility_purposes =
        editor.audiences.length > 0 ? ["faq_display", "kompis_retrieval"] : [];
    }
    await runAction(payload);
    setEditor(emptyEditor());
  }, [editor, runAction]);

  if (loading && articles.length === 0) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (errorMessage && articles.length === 0) {
    return (
      <div className="space-y-4 p-6">
        <h2 className="text-xl font-semibold text-slate-900">{labels.errorTitle}</h2>
        <p className="text-sm text-slate-600">{errorMessage}</p>
        <button
          type="button"
          className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-medium text-white"
          onClick={() => void load()}
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  return (
    <div className={`${PlatformLayoutClasses.sectionGap} w-full`}>
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{labels.title}</h2>
        <p className={`mt-2 ${PlatformLayoutClasses.pageSubtitle}`}>{labels.subtitle}</p>
        <p className="mt-3 text-xs text-slate-500">{labels.noDefaultAll}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_minmax(0,1.1fr)]">
        <aside className={`${PlatformLayoutClasses.card} space-y-3`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.categoriesTitle}</h3>
          {(
            [
              ["all", labels.categoryAll],
              ["general", labels.categoryGeneral],
            ] as const
          ).map(([id, label]) => {
            const active = category === id;
            return (
              <button
                key={id}
                type="button"
                className={`flex w-full min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 ${
                  active
                    ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                    : PlatformLayoutClasses.tabIdle
                }`}
                aria-pressed={active}
                onClick={() => {
                  setCategory(id);
                  setPage(0);
                }}
              >
                <span className="inline-flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                  <HelpIcon className="size-3.5" aria-hidden />
                </span>
                {label}
              </button>
            );
          })}
        </aside>

        <section className={`${PlatformLayoutClasses.card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{labels.questionListTitle}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/platform-knowledge-evolution/csv-import/template?kind=faq"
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
              <button
                type="button"
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white"
                onClick={() => setEditor(emptyEditor())}
              >
                {labels.createNew}
              </button>
            </div>
          </div>
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchPlaceholder}
          />
          {pageItems.length === 0 ? (
            <p className="text-sm text-slate-500">{labels.emptyList}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pageItems.map((article) => {
                const active = editor.articleId === article.id;
                return (
                  <li key={article.id}>
                    <button
                      type="button"
                      className={`w-full px-2 py-3 text-left ${
                        active ? "bg-emerald-50/80" : "hover:bg-slate-50"
                      }`}
                      onClick={() => selectArticle(article)}
                    >
                      <p className="text-sm font-medium text-slate-900">{article.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {article.summary || "—"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {evolutionLabels.workflowStatuses[article.workflow_status]}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {pageCount > 1 ? (
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-50"
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                ←
              </button>
              <span className="text-xs text-slate-500">
                {page + 1} / {pageCount}
              </span>
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs disabled:opacity-50"
                disabled={page >= pageCount - 1}
                onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
              >
                →
              </button>
            </div>
          ) : null}
        </section>

        <section className={`${PlatformLayoutClasses.card} space-y-4`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.editorTitle}</h3>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">{labels.fieldQuestion}</span>
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
              value={editor.question}
              onChange={(event) =>
                setEditor((prev) => ({ ...prev, question: event.target.value }))
              }
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">{labels.fieldAnswer}</span>
            <textarea
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
              rows={6}
              value={editor.answer}
              onChange={(event) =>
                setEditor((prev) => ({ ...prev, answer: event.target.value }))
              }
            />
          </label>

          <PlatformKompisAudiencePicker
            labels={audienceLabels}
            selected={editor.audiences}
            onChange={(audiences) => setEditor((prev) => ({ ...prev, audiences }))}
            groupLabel={audiencesGroupLabel}
            disabled={!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED || Boolean(editor.articleId)}
          />
          {!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED && audiencesPendingNote ? (
            <p className="text-xs text-slate-500">{audiencesPendingNote}</p>
          ) : null}

          <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3">
            <p className="text-xs font-medium text-slate-600">{labels.recipientsPreview}</p>
            {editor.audiences.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">{labels.recipientsEmpty}</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-2">
                {editor.audiences.map((audience) => (
                  <li
                    key={audience}
                    className="rounded-lg bg-white px-2 py-1 text-xs text-slate-700 ring-1 ring-slate-200"
                  >
                    {audienceLabels[audience]}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-slate-500">
              {labels.visibilityFaq} · {labels.visibilityKompis}
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-slate-200 px-3 py-3">
            <p className="text-xs font-medium text-slate-600">{labels.previewTitle}</p>
            <p className="mt-2 text-sm font-medium text-slate-900">
              {editor.question || "—"}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
              {editor.answer || "—"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!editor.articleId ? (
              <button
                type="button"
                disabled={busy || !editor.question.trim()}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                onClick={() => void saveDraft()}
              >
                {labels.saveDraft}
              </button>
            ) : null}
            {editor.articleId && editor.workflowStatus === "draft" ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                onClick={() =>
                  void runAction({
                    action: "update_workflow_status",
                    article_id: editor.articleId,
                    workflow_status: "review_required",
                  })
                }
              >
                {labels.submitReview}
              </button>
            ) : null}
            {editor.articleId && editor.workflowStatus === "review_required" ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white"
                onClick={() =>
                  void runAction({
                    action: "approve_article",
                    article_id: editor.articleId,
                    approval_role: "knowledge_admin",
                  })
                }
              >
                {labels.approve}
              </button>
            ) : null}
            {editor.articleId && editor.workflowStatus === "approved" ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white"
                onClick={() =>
                  void runAction({
                    action: "publish_article",
                    article_id: editor.articleId,
                  })
                }
              >
                {labels.publish}
              </button>
            ) : null}
            {editor.articleId && editor.workflowStatus !== "archived" ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                onClick={() =>
                  void runAction({
                    action: "archive_article",
                    article_id: editor.articleId,
                  })
                }
              >
                {labels.archive}
              </button>
            ) : null}
          </div>
        </section>
      </div>

      <KnowledgeCsvImportDialog
        kind="faq"
        labels={csvImportLabels}
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImported={() => void load()}
      />
    </div>
  );
}
