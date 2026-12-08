"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import { KompisActionKeyPicker } from "@/components/platform/platform-kompis/KompisActionKeyPicker";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import { PLATFORM_KOMPIS_AUDIENCES } from "@/lib/platform-kompis/audiences";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";
import {
  parseKnowledgeEvolutionCenter,
  type KnowledgeEvolutionCenterLabels,
} from "@/lib/platform-knowledge-evolution";
import type { KnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import type { PlatformKnowledgeCsvKind } from "@/lib/platform-knowledge-evolution/csv-import";
import { KnowledgeCsvImportDialog } from "@/components/platform/platform-knowledge-evolution/KnowledgeCsvImportDialog";
import { KnowledgeTranslationPlanDialog } from "@/components/platform/platform-knowledge-evolution/KnowledgeTranslationPlanDialog";
import type { PlatformKnowledgeAdminLabels } from "@/lib/platform-knowledge-evolution/admin/admin-labels";
import type { KnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";
import {
  archiveCategoryNode,
  categoryChildren,
  categoryTreeRoots,
  createBootstrapCategoryRegistry,
  createCoreCategoryRegistry,
  renameCategoryNode,
  reorderCategoryNode,
  upsertCategoryNode,
  type KnowledgeCategoryNode,
  type KnowledgeCategoryRegistry,
} from "@/lib/platform-knowledge-evolution/admin/category-registry";
import { filterArticlesByContentKind } from "@/lib/platform-knowledge-evolution/admin/content-kind";
import {
  EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  enrichArticleForAdmin,
  filterKnowledgeAdminArticles,
  shouldClearEditorSelection,
  type KnowledgeAdminArticleView,
  type KnowledgeAdminFilters,
} from "@/lib/platform-knowledge-evolution/admin/filters";
import { iconForKnowledgeCategoryKey } from "@/lib/platform-knowledge-evolution/admin/category-icons";
import { buildKnowledgeLocaleFilterOptions } from "@/lib/platform-knowledge-evolution/admin/locale-filters";
import {
  evaluateTranslationCompleteness,
  translationBadgeForArticle,
} from "@/lib/platform-knowledge-evolution/admin/translation-status";
import {
  labelKompisKnowledgeVideoPanelRef,
  labelKompisKnowledgeVideoProductRef,
} from "@/lib/platform-kompis-knowledge-video/display-labels";
import {
  listKompisKnowledgeVideoPanelRefs,
  listKompisKnowledgeVideoProductRefs,
} from "@/lib/platform-kompis-knowledge-video/targeting-register";
import { assertBulkPublicationAllowed } from "@/lib/platform-knowledge-evolution/csv-import/distribution";
import type { WorkflowStatus } from "@/lib/platform-knowledge-evolution/constants";
import {
  evaluateKnowledgePublishReadiness,
  type KnowledgePublishBlocker,
} from "@/lib/platform-knowledge-evolution/admin/publish-readiness";

const OVERVIEW_TIMEOUT_MS = 20_000;
const PAGE_SIZE = 12;

type PlatformKnowledgeAdminPanelProps = {
  kind: PlatformKnowledgeCsvKind;
  labels: PlatformKnowledgeAdminLabels;
  evolutionLabels: KnowledgeEvolutionCenterLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  audiencesPendingNote?: string;
  csvImportLabels: KnowledgeCsvImportLabels;
  translationLabels: KnowledgeTranslationLabels;
  /** Translated Core Action Registry labels (actionKey → display name). */
  actionLabels?: Record<string, string>;
};

type EditorState = {
  articleId: string | null;
  title: string;
  body: string;
  audiences: PlatformKompisAudience[];
  workflowStatus: WorkflowStatus | "new";
  externalId: string;
  categoryKey: string;
  subcategoryKey: string;
  actionKeys: string[];
};

function emptyEditor(categoryKey: string): EditorState {
  return {
    articleId: null,
    title: "",
    body: "",
    audiences: [],
    workflowStatus: "new",
    externalId: "",
    categoryKey,
    subcategoryKey: "",
    actionKeys: [],
  };
}

function editorSnapshot(state: EditorState): string {
  return JSON.stringify({
    articleId: state.articleId,
    title: state.title,
    body: state.body,
    audiences: state.audiences,
    categoryKey: state.categoryKey,
    subcategoryKey: state.subcategoryKey,
    actionKeys: state.actionKeys,
  });
}

export function PlatformKnowledgeAdminPanel({
  kind,
  labels,
  evolutionLabels,
  audienceLabels,
  audiencesGroupLabel,
  audiencesPendingNote,
  csvImportLabels,
  translationLabels,
  actionLabels,
}: PlatformKnowledgeAdminPanelProps) {
  const [articles, setArticles] = useState<KnowledgeAdminArticleView[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState<KnowledgeAdminFilters>(EMPTY_KNOWLEDGE_ADMIN_FILTERS);
  const [page, setPage] = useState(0);
  const [categoryRegistry, setCategoryRegistry] = useState<KnowledgeCategoryRegistry>(() =>
    createBootstrapCategoryRegistry(),
  );
  const [categoryDraftKey, setCategoryDraftKey] = useState("");
  const [categoryDraftLabel, setCategoryDraftLabel] = useState("");
  const [editor, setEditor] = useState<EditorState>(() => emptyEditor(""));
  const [editorBaseline, setEditorBaseline] = useState(() => editorSnapshot(emptyEditor("")));
  const [csvOpen, setCsvOpen] = useState(false);
  const [translationOpen, setTranslationOpen] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const FolderIcon = AIPIFY_ICONS["nav.knowledge"].component;
  const LanguageIcon = AIPIFY_ICONS["nav.language"].component;
  const bulkBlocked = !assertBulkPublicationAllowed().ok;
  const allCategoryLabel = kind === "article" ? labels.allArticles : labels.categoryAll;
  const exportHref = useMemo(() => {
    const params = new URLSearchParams({ kind });
    if (filters.locale && filters.locale !== "all") params.set("locale", filters.locale);
    if (filters.categoryKey && filters.categoryKey !== "all") {
      params.set("category_key", filters.categoryKey);
    }
    if (selectedIds.length > 0) params.set("ids", selectedIds.join(","));
    return `/api/platform-knowledge-evolution/csv-export?${params.toString()}`;
  }, [filters.categoryKey, filters.locale, kind, selectedIds]);

  const reloadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/platform-knowledge-evolution/categories", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        persistence?: string;
        nodes?: KnowledgeCategoryNode[];
      };
      if (json.persistence === "core" && Array.isArray(json.nodes) && json.nodes.length > 0) {
        setCategoryRegistry(createCoreCategoryRegistry(json.nodes));
      }
    } catch {
      // Keep current registry when Core categories are unavailable.
    }
  }, []);

  const persistCategoryUpsert = useCallback(
    async (input: {
      category_key: string;
      label: string;
      parent_key?: string | null;
      sort_order?: number;
    }) => {
      setCategoryBusy(true);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!res.ok) return false;
        await reloadCategories();
        return true;
      } catch {
        return false;
      } finally {
        setCategoryBusy(false);
      }
    },
    [reloadCategories],
  );

  const persistCategoryArchive = useCallback(
    async (categoryKey: string) => {
      setCategoryBusy(true);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/categories", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category_key: categoryKey }),
        });
        if (!res.ok) return false;
        await reloadCategories();
        return true;
      } catch {
        return false;
      } finally {
        setCategoryBusy(false);
      }
    },
    [reloadCategories],
  );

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
      const next = filterArticlesByContentKind(parsed.articles, kind).map(
        enrichArticleForAdmin,
      );
      setArticles(next);
    } catch (error) {
      if (controller.signal.aborted) setErrorMessage(labels.timedOut);
      else setErrorMessage(labels.errorTitle);
      if (!(error instanceof DOMException && error.name === "AbortError")) setArticles([]);
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) setLoading(false);
    }
  }, [kind, labels.errorTitle, labels.timedOut]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  useEffect(() => {
    void reloadCategories();
  }, [reloadCategories]);

  const localeOptions = useMemo(() => buildKnowledgeLocaleFilterOptions(articles), [articles]);
  const completeness = useMemo(() => evaluateTranslationCompleteness(articles), [articles]);
  const filtered = useMemo(
    () => filterKnowledgeAdminArticles(articles, filters),
    [articles, filters],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const roots = categoryTreeRoots(categoryRegistry);
  const subcats = editor.categoryKey
    ? categoryChildren(categoryRegistry, editor.categoryKey)
    : [];
  const products = listKompisKnowledgeVideoProductRefs();
  const panels = listKompisKnowledgeVideoPanelRefs();
  const coreCategories = categoryRegistry.persistence === "core";

  useEffect(() => {
    if (page > pageCount - 1) setPage(0);
  }, [page, pageCount]);

  const editorDirty = editorSnapshot(editor) !== editorBaseline;

  const confirmDiscardUnsaved = useCallback(() => {
    if (!editorDirty) return true;
    return window.confirm(labels.unsavedChangesConfirm);
  }, [editorDirty, labels.unsavedChangesConfirm]);

  useEffect(() => {
    if (!shouldClearEditorSelection(editor.articleId, filtered)) return;
    if (!confirmDiscardUnsaved()) return;
    const next = emptyEditor(filters.categoryKey !== "all" ? filters.categoryKey : "");
    setEditor(next);
    setEditorBaseline(editorSnapshot(next));
  }, [filtered, editor.articleId, filters.categoryKey, confirmDiscardUnsaved]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!editorDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [editorDirty]);

  const selectArticle = useCallback(
    (article: KnowledgeAdminArticleView) => {
      if (editor.articleId === article.id) return;
      if (!confirmDiscardUnsaved()) return;
      const next: EditorState = {
        articleId: article.id,
        title: article.title,
        body: article.summary,
        audiences: article.audiences ?? [],
        workflowStatus: article.workflow_status,
        externalId: article.externalId ?? "",
        categoryKey: article.categoryKey ?? "",
        subcategoryKey: article.subcategoryKey ?? "",
        actionKeys: article.actionKeys ?? [],
      };
      setEditor(next);
      setEditorBaseline(editorSnapshot(next));
    },
    [confirmDiscardUnsaved, editor.articleId],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      const key = article.categoryKey?.trim() || "";
      const sub = article.subcategoryKey?.trim() || "";
      if (!key) {
        counts.set("__unassigned__", (counts.get("__unassigned__") ?? 0) + 1);
        continue;
      }
      // Parent filter count: all articles assigned to this category (incl. any subcategory).
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (sub) counts.set(sub, (counts.get(sub) ?? 0) + 1);
    }
    return counts;
  }, [articles]);

  const categoryLabel = useCallback(
    (key: string) => {
      const localized = labels.categoryLabels?.[key];
      if (localized) return localized;
      return categoryRegistry.nodes.find((node) => node.key === key)?.label || key;
    },
    [categoryRegistry.nodes, labels.categoryLabels],
  );

  const translationLabel = useCallback(
    (badge: ReturnType<typeof translationBadgeForArticle>) => {
      switch (badge) {
        case "complete":
          return labels.translationComplete;
        case "partial":
          return labels.translationPartial;
        case "missing":
          return labels.translationMissing;
        case "outdated":
          return labels.translationOutdated;
        case "source":
          return labels.translationSource;
        default:
          return labels.translationUnknown;
      }
    },
    [labels],
  );

  const publishBlockerMessage = useCallback(
    (blocker: KnowledgePublishBlocker | "action_failed") => {
      switch (blocker) {
        case "not_approved":
          return labels.publishBlockedNotApproved;
        case "empty_audiences":
          return labels.publishBlockedEmptyAudiences;
        case "pending_classification":
          return labels.publishBlockedPendingClassification;
        case "missing_visibility_purpose":
          return labels.publishBlockedMissingVisibility;
        default:
          return labels.actionFailed;
      }
    },
    [labels],
  );

  const runAction = useCallback(
    async (
      payload: Record<string, unknown>,
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      setBusy(true);
      setErrorMessage(null);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          articles?: unknown;
        };
        if (!res.ok) {
          const code = json.error || "action_failed";
          const mapped =
            code === "publish_not_approved"
              ? "not_approved"
              : code === "publish_empty_audiences"
                ? "empty_audiences"
                : code === "publish_pending_classification"
                  ? "pending_classification"
                  : code === "publish_missing_visibility"
                    ? "missing_visibility_purpose"
                    : "action_failed";
          const message = publishBlockerMessage(mapped);
          setErrorMessage(message);
          return { ok: false, error: message };
        }
        const parsed = parseKnowledgeEvolutionCenter(json);
        if (parsed) {
          setArticles(parsed.articles.map(enrichArticleForAdmin));
          return { ok: true };
        }
        setErrorMessage(labels.actionFailed);
        return { ok: false, error: labels.actionFailed };
      } catch {
        setErrorMessage(labels.actionFailed);
        return { ok: false, error: labels.actionFailed };
      } finally {
        setBusy(false);
      }
    },
    [labels.actionFailed, publishBlockerMessage],
  );

  const persistAudiences = useCallback(
    async (articleId: string) => {
      if (!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) return { ok: true as const };
      return runAction({
        action: "update_article_audiences",
        article_id: articleId,
        audiences: editor.audiences,
        visibility_purposes:
          editor.audiences.length > 0 ? ["faq_display", "kompis_retrieval"] : [],
      });
    },
    [editor.audiences, runAction],
  );

  const saveDraft = useCallback(async () => {
    if (!editor.title.trim() || editor.articleId) return;
    const payload: Record<string, unknown> = {
      action: "create_article",
      title: editor.title.trim(),
      summary: editor.body.trim(),
      source: kind === "faq" ? "faq_update" : "internal_documentation",
    };
    if (editor.categoryKey.trim()) {
      payload.category_key = editor.categoryKey.trim().toLowerCase();
    }
    if (editor.subcategoryKey.trim()) {
      payload.subcategory_key = editor.subcategoryKey.trim().toLowerCase();
    }
    if (PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) {
      payload.audiences = editor.audiences;
      payload.visibility_purposes =
        editor.audiences.length > 0 ? ["faq_display", "kompis_retrieval"] : [];
    }
    if (editor.actionKeys.length > 0) {
      payload.action_keys = editor.actionKeys;
    }
    const result = await runAction(payload);
    if (!result.ok) return;
    // Preserve true unknown — never invent General after save.
    const next = emptyEditor(editor.categoryKey.trim());
    setEditor(next);
    setEditorBaseline(editorSnapshot(next));
  }, [editor, kind, runAction]);

  const heading = kind === "faq" ? labels.title : labels.articlesTitle;
  const subtitle = kind === "faq" ? labels.subtitle : labels.articlesSubtitle;
  const listTitle = kind === "faq" ? labels.questionListTitle : evolutionLabels.sections.articles;
  const titleField = kind === "faq" ? labels.fieldQuestion : labels.fieldTitle;
  const bodyField = kind === "faq" ? labels.fieldAnswer : labels.fieldBody;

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
        <h2 className="text-xl font-semibold text-slate-900">{heading}</h2>
        <p className={`mt-2 ${PlatformLayoutClasses.pageSubtitle}`}>{subtitle}</p>
        <p className="mt-3 text-xs text-slate-500">{labels.noDefaultAll}</p>
      </div>
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900"
        >
          {errorMessage}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2" aria-label={labels.languagesTitle}>
        <button
          type="button"
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${
            filters.locale === "all"
              ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
              : PlatformLayoutClasses.tabIdle
          }`}
          aria-pressed={filters.locale === "all"}
          onClick={() => {
            setFilters((prev) => ({ ...prev, locale: "all" }));
            setPage(0);
          }}
        >
          {labels.languageAll}
          <span className="rounded-md bg-white/80 px-1.5 text-xs tabular-nums text-slate-700">
            {articles.length}
          </span>
        </button>
        {localeOptions.map((option) => {
          const active = filters.locale === option.locale;
          return (
            <button
              key={option.locale}
              type="button"
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${
                active
                  ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                  : PlatformLayoutClasses.tabIdle
              }`}
              aria-pressed={active}
              onClick={() => {
                setFilters((prev) => ({ ...prev, locale: option.locale }));
                setPage(0);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={option.flagSrc} alt="" className="size-4 rounded-sm" />
              <span>{option.nativeNameUpper}</span>
              <span className="rounded-md bg-white/80 px-1.5 text-xs tabular-nums text-slate-700">
                {option.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2" aria-label={labels.filtersTitle}>
        <select
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          value={filters.productKey}
          aria-label={labels.filterProduct}
          onChange={(event) => {
            setFilters((prev) => ({
              ...prev,
              productKey: event.target.value as KnowledgeAdminFilters["productKey"],
            }));
            setPage(0);
          }}
        >
          <option value="all">
            {labels.filterProduct}: {labels.filterAll}
          </option>
          {products.map((key) => (
            <option key={key} value={key}>
              {labelKompisKnowledgeVideoProductRef(key, "en")}
            </option>
          ))}
        </select>
        <select
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          value={filters.panelKey}
          aria-label={labels.filterPanel}
          onChange={(event) => {
            setFilters((prev) => ({
              ...prev,
              panelKey: event.target.value as KnowledgeAdminFilters["panelKey"],
            }));
            setPage(0);
          }}
        >
          <option value="all">
            {labels.filterPanel}: {labels.filterAll}
          </option>
          {panels.map((key) => (
            <option key={key} value={key}>
              {labelKompisKnowledgeVideoPanelRef(key)}
            </option>
          ))}
        </select>
        <select
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          value={filters.audience}
          aria-label={labels.filterAudience}
          onChange={(event) => {
            setFilters((prev) => ({
              ...prev,
              audience: event.target.value as KnowledgeAdminFilters["audience"],
            }));
            setPage(0);
          }}
        >
          <option value="all">
            {labels.filterAudience}: {labels.filterAll}
          </option>
          {PLATFORM_KOMPIS_AUDIENCES.map((key) => (
            <option key={key} value={key}>
              {audienceLabels[key]}
            </option>
          ))}
        </select>
        <select
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          value={filters.workflowStatus}
          aria-label={labels.filterStatus}
          onChange={(event) => {
            setFilters((prev) => ({
              ...prev,
              workflowStatus: event.target.value as KnowledgeAdminFilters["workflowStatus"],
            }));
            setPage(0);
          }}
        >
          <option value="all">
            {labels.filterStatus}: {labels.filterAll}
          </option>
          {(Object.keys(evolutionLabels.workflowStatuses) as WorkflowStatus[]).map((key) => (
            <option key={key} value={key}>
              {evolutionLabels.workflowStatuses[key]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)_minmax(0,1.1fr)]">
        <aside className={`${PlatformLayoutClasses.card} space-y-3`}>
          <h3 className="text-sm font-semibold text-slate-900">{labels.categoriesTitle}</h3>
          <button
            type="button"
            className={`flex w-full min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 ${
              filters.categoryKey === "all"
                ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                : PlatformLayoutClasses.tabIdle
            }`}
            aria-pressed={filters.categoryKey === "all"}
            onClick={() => {
              setFilters((prev) => ({ ...prev, categoryKey: "all", subcategoryKey: "all" }));
              setPage(0);
            }}
          >
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
              <FolderIcon className="size-3.5" aria-hidden />
            </span>
            {allCategoryLabel}
            <span className="ml-auto text-xs tabular-nums text-slate-600">{articles.length}</span>
          </button>
          {roots.map((node) => {
            const active = filters.categoryKey === node.key;
            const children = categoryChildren(categoryRegistry, node.key);
            const CategoryIcon =
              AIPIFY_ICONS[iconForKnowledgeCategoryKey(node.key)].component;
            return (
              <div key={node.key} className="space-y-1">
                <button
                  type="button"
                  className={`flex w-full min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 ${
                    active
                      ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                      : PlatformLayoutClasses.tabIdle
                  }`}
                  aria-pressed={active}
                  onClick={() => {
                    setFilters((prev) => ({
                      ...prev,
                      categoryKey: node.key,
                      subcategoryKey: "all",
                    }));
                    setEditor((prev) => ({ ...prev, categoryKey: node.key, subcategoryKey: "" }));
                    setPage(0);
                  }}
                >
                  <span className="inline-flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                    <CategoryIcon className="size-3.5" aria-hidden />
                  </span>
                  <span className="flex-1">{categoryLabel(node.key)}</span>
                  <span className="tabular-nums text-[11px] text-slate-500">
                    {categoryCounts.get(node.key) ?? 0}
                  </span>
                </button>
                {active && children.length > 0 ? (
                  <div className="ml-4 space-y-1 border-l border-slate-100 pl-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      {labels.subcategoryTitle}
                    </p>
                    {children.map((child) => {
                      const childActive = filters.subcategoryKey === child.key;
                      return (
                        <button
                          key={child.key}
                          type="button"
                          className={`flex w-full min-h-9 items-center rounded-lg px-2 py-1.5 text-left text-xs font-medium ring-1 ${
                            childActive
                              ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                              : "bg-white text-slate-700 ring-slate-100"
                          }`}
                          onClick={() => {
                            setFilters((prev) => ({ ...prev, subcategoryKey: child.key }));
                            setEditor((prev) => ({ ...prev, subcategoryKey: child.key }));
                            setPage(0);
                          }}
                          aria-pressed={childActive}
                        >
                          <span className="flex-1">{categoryLabel(child.key)}</span>
                          <span className="tabular-nums text-[11px] text-slate-500">
                            {categoryCounts.get(child.key) ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <input
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              placeholder={labels.categoryKeyPlaceholder}
              value={categoryDraftKey}
              onChange={(event) => setCategoryDraftKey(event.target.value)}
            />
            <input
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              placeholder={labels.categoryLabelPlaceholder}
              value={categoryDraftLabel}
              onChange={(event) => setCategoryDraftLabel(event.target.value)}
            />
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                disabled={categoryBusy || !categoryDraftKey.trim()}
                className="rounded-lg bg-violet-700 px-2 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                onClick={() => {
                  if (!categoryDraftKey.trim()) return;
                  const key = categoryDraftKey.trim();
                  const label = categoryDraftLabel.trim() || key;
                  const parentKey =
                    filters.categoryKey !== "all" ? filters.categoryKey : null;
                  if (coreCategories) {
                    void persistCategoryUpsert({
                      category_key: key,
                      label,
                      parent_key: parentKey,
                    }).then((ok) => {
                      if (!ok) return;
                      setCategoryDraftKey("");
                      setCategoryDraftLabel("");
                    });
                    return;
                  }
                  setCategoryRegistry((prev) =>
                    upsertCategoryNode(prev, {
                      key,
                      label,
                      parentKey,
                    }),
                  );
                  setCategoryDraftKey("");
                  setCategoryDraftLabel("");
                }}
              >
                {labels.categoryCreate}
              </button>
              {filters.categoryKey !== "all" ? (
                <>
                  <button
                    type="button"
                    disabled={categoryBusy || !categoryDraftLabel.trim()}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                    onClick={() => {
                      if (!categoryDraftLabel.trim()) return;
                      const label = categoryDraftLabel.trim();
                      if (coreCategories) {
                        const node = categoryRegistry.nodes.find(
                          (entry) => entry.key === filters.categoryKey,
                        );
                        void persistCategoryUpsert({
                          category_key: filters.categoryKey,
                          label,
                          parent_key: node?.parentKey ?? null,
                          sort_order: node?.sortOrder,
                        }).then((ok) => {
                          if (!ok) return;
                          setCategoryDraftLabel("");
                        });
                        return;
                      }
                      setCategoryRegistry((prev) =>
                        renameCategoryNode(prev, filters.categoryKey, label),
                      );
                      setCategoryDraftLabel("");
                    }}
                  >
                    {labels.categoryRename}
                  </button>
                  <button
                    type="button"
                    disabled={categoryBusy}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                    onClick={() => {
                      void (async () => {
                        const before = categoryRegistry.nodes.find(
                          (entry) => entry.key === filters.categoryKey,
                        );
                        const reordered = reorderCategoryNode(
                          categoryRegistry,
                          filters.categoryKey,
                          "up",
                        );
                        const changed = reordered.nodes.filter((node) => {
                          const prior = categoryRegistry.nodes.find((entry) => entry.key === node.key);
                          return prior && prior.sortOrder !== node.sortOrder;
                        });
                        if (!before || changed.length === 0) return;
                        if (coreCategories) {
                          for (const node of changed) {
                            const ok = await persistCategoryUpsert({
                              category_key: node.key,
                              label: node.label,
                              parent_key: node.parentKey,
                              sort_order: node.sortOrder,
                            });
                            if (!ok) return;
                          }
                          return;
                        }
                        setCategoryRegistry(reordered);
                      })();
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={categoryBusy}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                    onClick={() => {
                      void (async () => {
                        const before = categoryRegistry.nodes.find(
                          (entry) => entry.key === filters.categoryKey,
                        );
                        const reordered = reorderCategoryNode(
                          categoryRegistry,
                          filters.categoryKey,
                          "down",
                        );
                        const changed = reordered.nodes.filter((node) => {
                          const prior = categoryRegistry.nodes.find((entry) => entry.key === node.key);
                          return prior && prior.sortOrder !== node.sortOrder;
                        });
                        if (!before || changed.length === 0) return;
                        if (coreCategories) {
                          for (const node of changed) {
                            const ok = await persistCategoryUpsert({
                              category_key: node.key,
                              label: node.label,
                              parent_key: node.parentKey,
                              sort_order: node.sortOrder,
                            });
                            if (!ok) return;
                          }
                          return;
                        }
                        setCategoryRegistry(reordered);
                      })();
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    disabled={categoryBusy}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                    onClick={() => {
                      if (coreCategories) {
                        void persistCategoryArchive(filters.categoryKey).then((ok) => {
                          if (!ok) return;
                          setFilters((prev) => ({
                            ...prev,
                            categoryKey: "all",
                            subcategoryKey: "all",
                          }));
                        });
                        return;
                      }
                      setCategoryRegistry((prev) =>
                        archiveCategoryNode(prev, filters.categoryKey),
                      );
                      setFilters((prev) => ({
                        ...prev,
                        categoryKey: "all",
                        subcategoryKey: "all",
                      }));
                    }}
                  >
                    {labels.categoryArchive}
                  </button>
                </>
              ) : null}
            </div>
            <p className="text-[11px] text-slate-500">
              {coreCategories
                ? labels.categoryPersistenceActive
                : labels.categoryPersistenceNote}
            </p>
          </div>
        </aside>

        <section className={`${PlatformLayoutClasses.card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{listTitle}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/platform-knowledge-evolution/csv-import/template?kind=${kind}`}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                {csvImportLabels.downloadTemplate}
              </a>
              <a
                href={exportHref}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900"
              >
                {csvImportLabels.exportCsv}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-900"
                onClick={() => setTranslationOpen(true)}
              >
                <LanguageIcon className="size-3.5" aria-hidden />
                {translationLabels.translateWithKompis}
              </button>
              <button
                type="button"
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white"
                onClick={() => {
                  if (!confirmDiscardUnsaved()) return;
                  const next = emptyEditor(
                    filters.categoryKey !== "all" ? filters.categoryKey : "",
                  );
                  setEditor(next);
                  setEditorBaseline(editorSnapshot(next));
                }}
              >
                {kind === "article" ? labels.newArticle : labels.createNew}
              </button>
            </div>
          </div>
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            value={filters.query}
            onChange={(event) => {
              setFilters((prev) => ({ ...prev, query: event.target.value }));
              setPage(0);
            }}
            placeholder={kind === "article" ? labels.searchArticles : labels.searchPlaceholder}
            aria-label={kind === "article" ? labels.searchArticles : labels.searchPlaceholder}
          />
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-xs font-medium text-slate-800">
              {labels.bulkSelectedCount.replace("{count}", String(selectedIds.length))}
            </p>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
              onClick={() => setSelectedIds(filtered.map((article) => article.id))}
            >
              {labels.bulkSelectAllFiltered}
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
              onClick={() => setSelectedIds([])}
            >
              {labels.bulkClearSelection}
            </button>
            <span className="text-[11px] text-slate-500">{labels.bulkPreviewTitle}</span>
            <button
              type="button"
              disabled
              title={labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-400 disabled:opacity-60"
            >
              {labels.bulkPublish}
            </button>
            <button
              type="button"
              disabled
              title={labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-400 disabled:opacity-60"
            >
              {labels.bulkUnpublish}
            </button>
            <button
              type="button"
              disabled
              title={labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-400 disabled:opacity-60"
            >
              {labels.bulkArchive}
            </button>
            <button
              type="button"
              disabled
              title={labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-400 disabled:opacity-60"
            >
              {labels.bulkDelete}
            </button>
            {bulkBlocked ? (
              <p className="basis-full text-[11px] text-amber-800">
                {labels.distributionBlocked} {labels.bulkGateActorE2eMissing}
              </p>
            ) : (
              <p className="basis-full text-[11px] text-slate-500">
                {labels.bulkRequiresConfirmation}
              </p>
            )}
          </div>
          {pageItems.length === 0 ? (
            <p className="text-sm text-slate-500">{labels.emptyList}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pageItems.map((article) => {
                const active = editor.articleId === article.id;
                const selected = selectedIds.includes(article.id);
                const badge = translationBadgeForArticle(article, completeness);
                const catText = article.categoryKey
                  ? categoryLabel(article.categoryKey)
                  : labels.categoryUnassigned;
                const subText = article.subcategoryKey
                  ? categoryLabel(article.subcategoryKey)
                  : "";
                return (
                  <li key={article.id} className="flex items-start gap-2 px-1 py-2">
                    <input
                      type="checkbox"
                      className="mt-3 size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      checked={selected}
                      aria-label={article.title}
                      onChange={(event) => {
                        setSelectedIds((prev) =>
                          event.target.checked
                            ? prev.includes(article.id)
                              ? prev
                              : [...prev, article.id]
                            : prev.filter((id) => id !== article.id),
                        );
                      }}
                    />
                    <button
                      type="button"
                      className={`min-w-0 flex-1 rounded-lg px-2 py-2 text-left ${
                        selected
                          ? "bg-emerald-50 outline outline-1 outline-emerald-500"
                          : active
                            ? "bg-emerald-50/80 outline outline-1 outline-emerald-500"
                            : "hover:bg-slate-50"
                      }`}
                      onClick={() => selectArticle(article)}
                    >
                      <p className="text-sm font-medium text-slate-900">{article.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {article.summary || "—"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {labels.identityLabel}: {article.externalId || article.id.slice(0, 8)} ·{" "}
                        {article.variantLocale?.toUpperCase() || "—"} · {catText}
                        {subText ? ` / ${subText}` : ""} ·{" "}
                        {evolutionLabels.workflowStatuses[article.workflow_status]} ·{" "}
                        {translationLabel(badge)}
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
              <span className="text-xs tabular-nums text-slate-500">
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
          {!editor.articleId && !editor.title.trim() && !editor.body.trim() ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600">
              {labels.editorEmptySelection}
            </p>
          ) : null}
          <div className="rounded-xl border border-violet-100 bg-violet-50/60 px-3 py-3">
            <p className="text-xs font-medium text-violet-900">{labels.ownershipTitle}</p>
            <p className="mt-1 text-sm text-violet-950">{labels.ownershipInternal}</p>
            <p className="mt-2 text-xs font-medium text-violet-900">{labels.distributionTitle}</p>
            <p className="mt-1 text-sm text-violet-950">
              {labels.distributionNone}
              {bulkBlocked ? ` · ${labels.distributionBlocked}` : ""}
            </p>
          </div>
          {editor.externalId ? (
            <p className="text-xs text-slate-500">
              {labels.identityLabel}: <span className="font-medium text-slate-800">{editor.externalId}</span>
            </p>
          ) : null}
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">{titleField}</span>
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
              value={editor.title}
              onChange={(event) => setEditor((prev) => ({ ...prev, title: event.target.value }))}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-slate-600">{bodyField}</span>
            <textarea
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
              rows={6}
              value={editor.body}
              onChange={(event) => setEditor((prev) => ({ ...prev, body: event.target.value }))}
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">{labels.categoriesTitle}</span>
              <select
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={editor.categoryKey}
                onChange={(event) =>
                  setEditor((prev) => ({
                    ...prev,
                    categoryKey: event.target.value,
                    subcategoryKey: "",
                  }))
                }
              >
                <option value="">{labels.categoryUnassigned}</option>
                {roots.map((node) => (
                  <option key={node.key} value={node.key}>
                    {categoryLabel(node.key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">{labels.subcategoryTitle}</span>
              <select
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={editor.subcategoryKey}
                onChange={(event) =>
                  setEditor((prev) => ({ ...prev, subcategoryKey: event.target.value }))
                }
              >
                <option value="">{labels.filterAll}</option>
                {subcats.map((node) => (
                  <option key={node.key} value={node.key}>
                    {categoryLabel(node.key)}
                  </option>
                ))}
              </select>
            </label>
          </div>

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

          <KompisActionKeyPicker
            labels={{
              title: labels.actionKeysTitle,
              search: labels.actionKeysSearch,
              empty: labels.actionKeysEmpty,
              remove: labels.actionKeysRemove,
              unavailable: labels.actionKeysUnavailable,
              selectedCount: labels.actionKeysSelectedCount,
              audiencesRequired: labels.actionKeysAudiencesRequired,
              languageCenterNote: labels.actionKeysLanguageCenterNote,
              languageCenterLink: labels.actionKeysLanguageCenterLink,
              groups: labels.actionKeyGroups,
            }}
            selected={editor.actionKeys}
            onChange={(actionKeys) => setEditor((prev) => ({ ...prev, actionKeys }))}
            audiences={editor.audiences}
            actionLabels={actionLabels}
          />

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
            <p className="mt-2 text-sm font-medium text-slate-900">{editor.title || "—"}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{editor.body || "—"}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!editor.articleId ? (
              <button
                type="button"
                disabled={busy || !editor.title.trim()}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                onClick={() => void saveDraft()}
              >
                {labels.saveDraft}
              </button>
            ) : null}
            {editor.articleId ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-900"
                onClick={() => {
                  void (async () => {
                    const meta = await runAction({
                      action: "update_article_metadata",
                      article_id: editor.articleId,
                      title: editor.title.trim(),
                      summary: editor.body.trim(),
                      category_key: editor.categoryKey.trim().toLowerCase() || null,
                      subcategory_key: editor.subcategoryKey.trim().toLowerCase() || null,
                    });
                    if (!meta.ok) return;
                    const audiences = await persistAudiences(editor.articleId!);
                    if (!audiences.ok) return;
                    setEditorBaseline(editorSnapshot(editor));
                  })();
                }}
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
                onClick={() => {
                  void (async () => {
                    // Persist audiences/purposes first — Core publish requires them.
                    const audiences = await persistAudiences(editor.articleId!);
                    if (!audiences.ok) return;
                    const readiness = evaluateKnowledgePublishReadiness({
                      workflowStatus: editor.workflowStatus,
                      audiences: editor.audiences,
                      visibilityPurposes:
                        editor.audiences.length > 0
                          ? ["faq_display", "kompis_retrieval"]
                          : [],
                    });
                    if (!readiness.ok) {
                      setErrorMessage(publishBlockerMessage(readiness.blockers[0]!));
                      return;
                    }
                    await runAction({
                      action: "publish_article",
                      article_id: editor.articleId,
                    });
                  })();
                }}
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
        kind={kind}
        labels={csvImportLabels}
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImported={() => void load()}
      />
      <KnowledgeTranslationPlanDialog
        open={translationOpen}
        kind={kind === "faq" ? "faq" : "article"}
        labels={translationLabels}
        localeOptions={localeOptions.map((option) => ({
          id: option.locale,
          label: option.nativeNameUpper,
          flagSrc: option.flagSrc,
        }))}
        sourceLocaleLabel={
          localeOptions.find((option) => option.locale === "no")?.nativeNameUpper ?? "NO"
        }
        selectedIds={selectedIds}
        onClose={() => setTranslationOpen(false)}
      />
    </div>
  );
}
