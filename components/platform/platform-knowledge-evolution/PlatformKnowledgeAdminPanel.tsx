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
import { type KnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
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
import {
  EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  enrichArticleForAdmin,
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
import type { WorkflowStatus } from "@/lib/platform-knowledge-evolution/constants";
import type { KnowledgeBulkAction } from "@/lib/platform-knowledge-evolution/admin/bulk-actions";
import {
  DEFAULT_PUBLISH_VISIBILITY_PURPOSES,
  evaluatePublishReadiness,
  type PublishBlockerCode,
} from "@/lib/platform-knowledge-evolution/publish-readiness";

const OVERVIEW_TIMEOUT_MS = 60_000;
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
  const [selectionMode, setSelectionMode] = useState<"selected" | "all_matching">(
    "selected",
  );
  const [matchingCount, setMatchingCount] = useState(0);
  const [kindCount, setKindCount] = useState(0);
  const [serverLocaleOptions, setServerLocaleOptions] = useState<
    ReturnType<typeof buildKnowledgeLocaleFilterOptions>
  >([]);
  const [serverCategoryCounts, setServerCategoryCounts] = useState<Record<string, number>>(
    {},
  );
  const [serverCompleteness, setServerCompleteness] = useState<
    ReturnType<typeof evaluateTranslationCompleteness>
  >([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [bulkEnabled, setBulkEnabled] = useState(false);
  const [bulkPreview, setBulkPreview] = useState<{
    action: KnowledgeBulkAction;
    eligibleCount: number;
    excludedCount: number;
    selectedCount: number;
  } | null>(null);
  const [bulkResult, setBulkResult] = useState<{
    succeeded: number;
    failed: number;
    skipped: number;
    remaining: number;
    failedIds: string[];
    action: KnowledgeBulkAction;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const FolderIcon = AIPIFY_ICONS["nav.knowledge"].component;
  const LanguageIcon = AIPIFY_ICONS["nav.language"].component;
  const bulkBlocked = !bulkEnabled;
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
      const res = await fetch("/api/platform-knowledge-evolution/admin-list", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          filters,
          page,
          page_size: PAGE_SIZE,
        }),
      });
      if (!res.ok) {
        setArticles([]);
        setErrorMessage(labels.errorTitle);
        return;
      }
      const json = (await res.json()) as {
        articles?: KnowledgeAdminArticleView[];
        matchingCount?: number;
        kindCount?: number;
        localeOptions?: ReturnType<typeof buildKnowledgeLocaleFilterOptions>;
        categoryCounts?: Record<string, number>;
        completeness?: ReturnType<typeof evaluateTranslationCompleteness>;
      };
      if (!Array.isArray(json.articles)) {
        setArticles([]);
        setErrorMessage(labels.errorTitle);
        return;
      }
      setArticles(json.articles.map(enrichArticleForAdmin));
      setMatchingCount(json.matchingCount ?? json.articles.length);
      setKindCount(json.kindCount ?? json.articles.length);
      setServerLocaleOptions(json.localeOptions ?? []);
      setServerCategoryCounts(json.categoryCounts ?? {});
      setServerCompleteness(json.completeness ?? []);
    } catch (error) {
      if (controller.signal.aborted) setErrorMessage(labels.timedOut);
      else setErrorMessage(labels.errorTitle);
      if (!(error instanceof DOMException && error.name === "AbortError")) setArticles([]);
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) setLoading(false);
    }
  }, [filters, kind, labels.errorTitle, labels.timedOut, page]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  useEffect(() => {
    void reloadCategories();
  }, [reloadCategories]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/platform-knowledge-evolution/bulk", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as { bulkEnabled?: boolean };
        if (!cancelled) setBulkEnabled(json.bulkEnabled === true);
      } catch {
        if (!cancelled) setBulkEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const requestBulkPreview = useCallback(
    async (action: KnowledgeBulkAction) => {
      setActionError(null);
      setBulkResult(null);
      const res = await fetch("/api/platform-knowledge-evolution/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "preview",
          kind,
          action,
          selection_mode: selectionMode,
          selected_ids: selectedIds,
          page,
          filters,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        plan?: {
          eligibleCount: number;
          excludedCount: number;
          selectedCount: number;
        };
      };
      if (!res.ok || !json.plan) {
        setActionError(labels.bulkActionFailed);
        return;
      }
      setBulkPreview({
        action,
        eligibleCount: json.plan.eligibleCount,
        excludedCount: json.plan.excludedCount,
        selectedCount: json.plan.selectedCount,
      });
    },
    [filters, kind, labels.bulkActionFailed, page, selectedIds, selectionMode],
  );

  const executeBulk = useCallback(
    async (action: KnowledgeBulkAction, retryIds?: string[]) => {
      setBusy(true);
      setActionError(null);
      try {
        let ids = retryIds?.length ? retryIds : selectedIds;
        let succeeded = 0;
        let failed = 0;
        let skipped = 0;
        let remaining = 0;
        const failedIds: string[] = [];
        for (let attempt = 0; attempt < 60; attempt += 1) {
          const res = await fetch("/api/platform-knowledge-evolution/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              intent: "execute",
              confirm: "bulk_knowledge_action",
              kind,
              action,
              selection_mode:
                retryIds?.length || attempt > 0 ? "selected" : selectionMode,
              selected_ids: ids,
              page,
              filters,
            }),
          });
          const json = (await res.json().catch(() => ({}))) as {
            error?: string;
            counts?: {
              succeeded: number;
              failed: number;
              skipped: number;
              remaining: number;
            };
            remainingIds?: string[];
            results?: Array<{ id: string; status: string }>;
          };
          if (!res.ok || !json.counts) {
            setActionError(labels.bulkActionFailed);
            return;
          }
          succeeded += json.counts.succeeded;
          failed += json.counts.failed;
          skipped += json.counts.skipped;
          remaining = json.counts.remaining;
          failedIds.push(
            ...(json.results ?? [])
              .filter((row) => row.status === "failed")
              .map((row) => row.id),
          );
          const nextIds = json.remainingIds ?? [];
          if (nextIds.length === 0) break;
          ids = nextIds;
        }
        setBulkResult({
          action,
          succeeded,
          failed,
          skipped,
          remaining,
          failedIds,
        });
        setBulkPreview(null);
        await load();
      } finally {
        setBusy(false);
      }
    },
    [filters, kind, labels.bulkActionFailed, load, page, selectedIds, selectionMode],
  );

  const [registryLocaleOptions, setRegistryLocaleOptions] = useState<
    Array<{
      id: string;
      label: string;
      flagSrc: string | null;
      translationReadiness?: "ready" | "provider_unsupported" | "inactive";
    }>
  >([]);
  const localeOptions = useMemo(
    () =>
      serverLocaleOptions.length > 0
        ? serverLocaleOptions
        : buildKnowledgeLocaleFilterOptions(articles),
    [articles, serverLocaleOptions],
  );
  const completeness = useMemo(
    () =>
      serverCompleteness.length > 0
        ? serverCompleteness
        : evaluateTranslationCompleteness(articles),
    [articles, serverCompleteness],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const sourceLocale =
          filters.locale !== "all" ? filters.locale.trim().toLowerCase() : "";
        const localesUrl = sourceLocale
          ? `/api/platform-knowledge-evolution/locales?source=${encodeURIComponent(sourceLocale)}`
          : "/api/platform-knowledge-evolution/locales";
        const res = await fetch(localesUrl, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          translation_targets?: Array<{
            id: string;
            nativeNameUpper: string;
            flagSrc: string | null;
            translationReadiness: "ready" | "provider_unsupported" | "inactive";
          }>;
          active?: Array<{
            id: string;
            nativeNameUpper: string;
            flagSrc: string | null;
            translationReadiness: "ready" | "provider_unsupported" | "inactive";
          }>;
        };
        if (cancelled) return;
        const rows = json.active?.length ? json.active : json.translation_targets ?? [];
        setRegistryLocaleOptions(
          rows.map((row) => ({
            id: row.id,
            label: row.nativeNameUpper,
            flagSrc: row.flagSrc,
            translationReadiness: row.translationReadiness,
          })),
        );
      } catch {
        /* keep filter-derived fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters.locale]);
  const filtered = articles;
  const pageCount = Math.max(1, Math.ceil(matchingCount / PAGE_SIZE));
  const pageItems = articles;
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
    for (const [key, value] of Object.entries(serverCategoryCounts)) {
      counts.set(key, value);
    }
    return counts;
  }, [serverCategoryCounts]);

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

  const labelForActionError = useCallback(
    (code: string): string => {
      switch (code) {
        case "classification_pending":
          return labels.publishBlockers.classification_pending;
        case "not_approved":
          return labels.publishBlockers.not_approved;
        case "empty_audiences":
          return labels.publishBlockers.empty_audiences;
        case "missing_visibility_purpose":
          return labels.publishBlockers.missing_visibility_purpose;
        case "merchant_program_scope_required":
          return labels.publishBlockers.merchant_program_scope_required;
        case "rpc_unavailable":
          return labels.errorTitle;
        default:
          return labels.publishActionFailed;
      }
    },
    [labels],
  );

  const runAction = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
      setActionError(null);
      try {
        const res = await fetch("/api/platform-knowledge-evolution/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, compact: true }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!res.ok) {
          setActionError(labelForActionError(String(body.error ?? "action_failed")));
          return;
        }
        await load();
      } finally {
        setBusy(false);
      }
    },
    [labelForActionError, load],
  );

  const selectedArticle = useMemo(
    () => articles.find((article) => article.id === editor.articleId) ?? null,
    [articles, editor.articleId],
  );

  const publishReadiness = useMemo(() => {
    if (!selectedArticle) return null;
    return evaluatePublishReadiness({
      workflow_status: selectedArticle.workflow_status,
      audiences: editor.audiences.length ? editor.audiences : selectedArticle.audiences,
      visibility_purposes:
        selectedArticle.visibility_purposes?.length
          ? selectedArticle.visibility_purposes
          : [...DEFAULT_PUBLISH_VISIBILITY_PURPOSES],
      audience_classification_status: selectedArticle.audience_classification_status,
      program_scope: selectedArticle.program_scope,
    });
  }, [editor.audiences, selectedArticle]);

  const labelForBlocker = useCallback(
    (code: PublishBlockerCode): string => labels.publishBlockers[code],
    [labels],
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
    await runAction(payload);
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
    <div
      className={`${PlatformLayoutClasses.sectionGap} w-full pb-[max(1.5rem,var(--aipify-kompis-dock-clearance,0px))]`}
    >
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{heading}</h2>
        <p className={`mt-2 ${PlatformLayoutClasses.pageSubtitle}`}>{subtitle}</p>
        <p className="mt-3 text-xs text-slate-500">{labels.noDefaultAll}</p>
      </div>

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
              {" · "}
              {matchingCount}{" "}
              {kind === "article" ? labels.articleCountLabel : labels.categoryCountLabel}
              {kindCount !== matchingCount ? ` / ${kindCount}` : ""}
            </p>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
              onClick={() => {
                setSelectionMode("selected");
                setSelectedIds(pageItems.map((article) => article.id));
              }}
            >
              {labels.bulkSelectPage}
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
              onClick={() => {
                void (async () => {
                  const res = await fetch("/api/platform-knowledge-evolution/admin-list", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      kind,
                      filters,
                      page: 0,
                      page_size: PAGE_SIZE,
                      ids_only: true,
                    }),
                  });
                  const json = (await res.json().catch(() => ({}))) as {
                    matchingIds?: string[];
                  };
                  if (!res.ok || !Array.isArray(json.matchingIds)) {
                    setActionError(labels.bulkActionFailed);
                    return;
                  }
                  setSelectionMode("all_matching");
                  setSelectedIds(json.matchingIds);
                })();
              }}
            >
              {labels.bulkSelectAllFiltered}
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
              onClick={() => {
                setSelectionMode("selected");
                setSelectedIds([]);
              }}
            >
              {labels.bulkClearSelection}
            </button>
            <span className="text-[11px] text-slate-500">{labels.bulkPreviewTitle}</span>
            <button
              type="button"
              disabled={bulkBlocked || busy || selectedIds.length === 0}
              title={bulkBlocked ? labels.distributionBlocked : labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 disabled:text-slate-400 disabled:opacity-60"
              onClick={() => void requestBulkPreview("publish")}
            >
              {labels.bulkPublish}
            </button>
            <button
              type="button"
              disabled={bulkBlocked || busy || selectedIds.length === 0}
              title={bulkBlocked ? labels.distributionBlocked : labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 disabled:text-slate-400 disabled:opacity-60"
              onClick={() => void requestBulkPreview("unpublish")}
            >
              {labels.bulkUnpublish}
            </button>
            <button
              type="button"
              disabled={bulkBlocked || busy || selectedIds.length === 0}
              title={bulkBlocked ? labels.distributionBlocked : labels.bulkRequiresConfirmation}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 disabled:text-slate-400 disabled:opacity-60"
              onClick={() => void requestBulkPreview("archive")}
            >
              {labels.bulkArchive}
            </button>
            <button
              type="button"
              disabled
              title={labels.bulkDeleteDisabled}
              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-400 disabled:opacity-60"
            >
              {labels.bulkDelete}
            </button>
            {bulkBlocked ? (
              <p className="basis-full text-[11px] text-amber-800">{labels.distributionBlocked}</p>
            ) : (
              <p className="basis-full text-[11px] text-slate-500">
                {labels.bulkRequiresConfirmation}
              </p>
            )}
            {bulkResult ? (
              <p className="basis-full text-[11px] text-slate-700">
                {labels.bulkPublishedCount
                  .replace("{done}", String(bulkResult.succeeded))
                  .replace("{total}", String(bulkResult.succeeded + bulkResult.failed))}
                {bulkResult.failed > 0 || bulkResult.remaining > 0
                  ? ` · ${labels.bulkPartialResult}`
                  : ""}
                {bulkResult.failedIds.length > 0 ? (
                  <button
                    type="button"
                    className="ml-2 underline"
                    onClick={() => void executeBulk(bulkResult.action, bulkResult.failedIds)}
                  >
                    {labels.bulkRetryFailed}
                  </button>
                ) : null}
              </p>
            ) : null}
          </div>
          {bulkPreview ? (
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
              <p className="font-medium text-slate-900">{labels.bulkConfirmTitle}</p>
              <p className="mt-1">
                {labels.bulkEligibleCount.replace("{count}", String(bulkPreview.eligibleCount))}
                {" · "}
                {labels.bulkExcludedCount.replace("{count}", String(bulkPreview.excludedCount))}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || bulkPreview.eligibleCount === 0}
                  className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  onClick={() => void executeBulk(bulkPreview.action)}
                >
                  {labels.bulkConfirmAction}
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                  onClick={() => setBulkPreview(null)}
                >
                  {labels.bulkCancel}
                </button>
              </div>
            </div>
          ) : null}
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
                        setSelectionMode("selected");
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
            disabled={!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED}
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
                    await runAction({
                      action: "update_article_metadata",
                      article_id: editor.articleId,
                      title: editor.title.trim(),
                      summary: editor.body.trim(),
                      category_key: editor.categoryKey.trim().toLowerCase() || null,
                      subcategory_key: editor.subcategoryKey.trim().toLowerCase() || null,
                    });
                    // Persist audiences/purposes on Save so individual publish is not silent
                    // when classification is still pending. Publish path still re-confirms.
                    if (
                      PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED &&
                      editor.audiences.length > 0
                    ) {
                      await runAction({
                        action: "update_article_audiences",
                        article_id: editor.articleId,
                        audiences: editor.audiences,
                        visibility_purposes: [...DEFAULT_PUBLISH_VISIBILITY_PURPOSES],
                      });
                    }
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
            {editor.articleId && publishReadiness ? (
              <div className="w-full space-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <p className="font-medium text-slate-900">{labels.publishReadinessTitle}</p>
                <p>
                  {labels.classificationStatusLabel}:{" "}
                  {labels.classificationStatuses[
                    (selectedArticle?.audience_classification_status ??
                      "pending_classification") as keyof typeof labels.classificationStatuses
                  ] ?? labels.classificationStatuses.pending_classification}
                </p>
                {publishReadiness.blockers.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-4">
                    {publishReadiness.blockers.map((code) => (
                      <li key={code}>{labelForBlocker(code)}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{labels.publishReady}</p>
                )}
                {publishReadiness.classificationConfirmable ? (
                  <p>{labels.classificationConfirmHint}</p>
                ) : null}
              </div>
            ) : null}
            {actionError ? (
              <p className="w-full text-xs text-red-700" role="alert">
                {actionError}
              </p>
            ) : null}
            {editor.articleId && editor.workflowStatus === "approved" ? (
              <button
                type="button"
                disabled={busy || editor.audiences.length === 0}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                onClick={() =>
                  void runAction({
                    action: "publish_article",
                    article_id: editor.articleId,
                    audiences: editor.audiences,
                    visibility_purposes: [...DEFAULT_PUBLISH_VISIBILITY_PURPOSES],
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
        localeOptions={
          registryLocaleOptions.length > 0
            ? registryLocaleOptions
            : localeOptions.map((option) => ({
                id: option.locale,
                label: option.nativeNameUpper,
                flagSrc: option.flagSrc,
                translationReadiness: option.translationReadiness as
                  | "ready"
                  | "provider_unsupported"
                  | "inactive"
                  | undefined,
              }))
        }
        sourceLocale={filters.locale !== "all" ? filters.locale : ""}
        sourceLocaleLabel={
          filters.locale !== "all"
            ? (localeOptions.find((option) => option.locale === filters.locale)?.nativeNameUpper ??
              filters.locale.toUpperCase())
            : ""
        }
        selectedIds={selectedIds}
        onClose={() => setTranslationOpen(false)}
      />
    </div>
  );
}
