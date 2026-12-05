"use client";

import { useCallback, useEffect, useState } from "react";
import { PlatformEmptyState } from "@/components/platform/PlatformEmptyState";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import {
  KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES,
  isKompisKnowledgeVideoSyntheticFixture,
  labelKompisKnowledgeVideoLocale,
  labelKompisKnowledgeVideoPanelRef,
  labelKompisKnowledgeVideoProductRef,
  labelKompisKnowledgeVideoStatus,
  listKompisKnowledgeVideoCaptionLocales,
  listKompisKnowledgeVideoPanelRefs,
  listKompisKnowledgeVideoProductRefs,
  parseKompisKnowledgeVideoList,
  validateKompisKnowledgeVideoUpload,
  type KompisKnowledgeVideo,
  type KompisKnowledgeVideoAdminLabels,
  type KompisKnowledgeVideoSource,
} from "@/lib/platform-kompis-knowledge-video";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { KompisKnowledgeVideoCard } from "./KompisKnowledgeVideoCard";

const PRODUCT_REF_OPTIONS = listKompisKnowledgeVideoProductRefs();
const PANEL_REF_OPTIONS = listKompisKnowledgeVideoPanelRefs();
const LOCALE_OPTIONS = [...listKompisKnowledgeVideoCaptionLocales()];

type KompisKnowledgeVideoAdminPanelProps = {
  labels: KompisKnowledgeVideoAdminLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  locale: string;
};

export function KompisKnowledgeVideoAdminPanel({
  labels,
  audienceLabels,
  audiencesGroupLabel,
  locale,
}: KompisKnowledgeVideoAdminPanelProps) {
  const [items, setItems] = useState<KompisKnowledgeVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [persistenceEnabled, setPersistenceEnabled] = useState(false);
  const [storageEnabled, setStorageEnabled] = useState(false);
  const [sqlPending, setSqlPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [source, setSource] = useState<KompisKnowledgeVideoSource>("youtube_id");
  const [mp4File, setMp4File] = useState<File | null>(null);
  const [audiences, setAudiences] = useState<PlatformKompisAudience[]>([]);
  const [productRefs, setProductRefs] = useState<string[]>([]);
  const [panelRefs, setPanelRefs] = useState<string[]>([]);
  const [locales, setLocales] = useState<string[]>([...LOCALE_OPTIONS]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [audienceFilter, setAudienceFilter] = useState<string>("all");
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/platform-kompis-knowledge-video/list", { cache: "no-store" });
      const json = (await res.json()) as {
        ok?: boolean;
        reason?: string;
        persistenceEnabled?: boolean;
        storageEnabled?: boolean;
        items?: unknown;
        message?: string;
      };
      if (json.reason === "knowledge_video_sql_pending") {
        setSqlPending(true);
        setPersistenceEnabled(false);
        setStorageEnabled(false);
        setItems([]);
        return;
      }
      setSqlPending(false);
      setPersistenceEnabled(json.persistenceEnabled === true);
      setStorageEnabled(json.storageEnabled === true);
      setItems(parseKompisKnowledgeVideoList(json.items ?? json));
      if (!res.ok && json.ok === false) {
        setError(json.message ?? labels.sqlPendingTitle);
      }
    } catch {
      setError(labels.sqlPendingTitle);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [labels.sqlPendingTitle]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
      setValidationError(null);
      try {
        const res = await fetch("/api/platform-kompis-knowledge-video/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (json.reason === "knowledge_video_sql_pending") {
          setSqlPending(true);
          return;
        }
        if (!res.ok) {
          setValidationError(
            typeof json.reason === "string"
              ? `${labels.validationError}: ${json.reason}`
              : labels.validationError,
          );
          return;
        }
        if (json.items) setItems(parseKompisKnowledgeVideoList(json.items));
        else await load();
      } finally {
        setBusy(false);
      }
    },
    [labels.validationError, load],
  );

  const handleCreate = useCallback(async () => {
    if (!title.trim()) return;
    if (locales.length === 0) {
      setValidationError(`${labels.validationError}: locales_required`);
      return;
    }

    let storagePath: string | null = null;
    if (source === "upload_mp4") {
      if (!storageEnabled) {
        setValidationError(`${labels.validationError}: storage_pending`);
        return;
      }
      if (!mp4File) {
        setValidationError(`${labels.validationError}: file_required`);
        return;
      }
      const validation = validateKompisKnowledgeVideoUpload({
        source: "upload_mp4",
        mimeType: mp4File.type || "video/mp4",
        byteSize: mp4File.size,
      });
      if (!validation.ok) {
        setValidationError(`${labels.validationError}: ${validation.reason}`);
        return;
      }
      setBusy(true);
      setValidationError(null);
      try {
        const intentRes = await fetch("/api/platform-kompis-knowledge-video/upload-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: mp4File.name,
            mime_type: mp4File.type || "video/mp4",
            byte_size: mp4File.size,
          }),
        });
        const intent = await intentRes.json();
        if (!intentRes.ok || !intent.ok || !intent.storage_path || !intent.token) {
          setValidationError(
            `${labels.validationError}: ${intent.reason ?? intent.error ?? "upload_intent_failed"}`,
          );
          return;
        }
        const supabase = createBrowserSupabase();
        const { error: uploadError } = await supabase.storage
          .from(String(intent.bucket))
          .uploadToSignedUrl(String(intent.storage_path), String(intent.token), mp4File, {
            contentType: mp4File.type || "video/mp4",
            upsert: false,
          });
        if (uploadError) {
          setValidationError(`${labels.validationError}: ${uploadError.message}`);
          return;
        }
        storagePath = String(intent.storage_path);
      } finally {
        setBusy(false);
      }
    } else {
      const validation = validateKompisKnowledgeVideoUpload({
        source: "youtube_id",
        youtubeVideoId: youtubeId,
      });
      if (!validation.ok) {
        setValidationError(`${labels.validationError}: ${validation.reason}`);
        return;
      }
    }

    await runAction({
      action: "create_draft",
      title: title.trim(),
      description: description.trim(),
      source,
      youtube_video_id: source === "youtube_id" ? youtubeId.trim() : null,
      storage_path: storagePath,
      mime_type: source === "upload_mp4" ? "video/mp4" : null,
      byte_size: source === "upload_mp4" && mp4File ? mp4File.size : null,
      audiences,
      locales,
      product_refs: productRefs,
      panel_refs: panelRefs,
    });
    setTitle("");
    setDescription("");
    setYoutubeId("");
    setMp4File(null);
    setAudiences([]);
    setLocales([...LOCALE_OPTIONS]);
    setProductRefs([]);
    setPanelRefs([]);
    setCreateOpen(false);
  }, [
    audiences,
    description,
    labels.validationError,
    locales,
    mp4File,
    panelRefs,
    productRefs,
    runAction,
    source,
    storageEnabled,
    title,
    youtubeId,
  ]);

  if (loading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.title}</span>
      </div>
    );
  }

  if (sqlPending || !persistenceEnabled) {
    return (
      <section className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-6">
        <h2 className="text-lg font-semibold text-amber-950">{labels.sqlPendingTitle}</h2>
        <p className="text-sm text-amber-900">{labels.sqlPendingBody}</p>
        <p className="text-xs text-amber-800">{labels.merchantIsolationNote}</p>
        <p className="text-xs text-amber-800">{labels.noAutoPublishNote}</p>
        <button
          type="button"
          className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-950"
          onClick={() => void load()}
        >
          {labels.retry}
        </button>
      </section>
    );
  }

  const libraryItems = items.filter((video) => !isKompisKnowledgeVideoSyntheticFixture(video));
  const kpiTotal = libraryItems.length;
  const kpiPublished = libraryItems.filter(
    (video) => video.status === "published_internal" || video.status === "published_public",
  ).length;
  const kpiDraft = libraryItems.filter(
    (video) => video.status === "draft" || video.status === "preview",
  ).length;
  const kpiArchived = libraryItems.filter((video) => video.status === "archived").length;
  const visibleItems = libraryItems.filter((video) => {
    if (statusFilter !== "all" && video.status !== statusFilter) return false;
    if (
      audienceFilter !== "all" &&
      !video.audiences.map(String).includes(audienceFilter)
    ) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      video.title.toLowerCase().includes(q) ||
      video.description.toLowerCase().includes(q) ||
      video.productRefs.some((ref) =>
        labelKompisKnowledgeVideoProductRef(ref, locale).toLowerCase().includes(q),
      )
    );
  });

  return (
    <div className={PlatformLayoutClasses.sectionGap}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900">{labels.title}</h2>
          <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
          <p className="text-xs text-slate-500">{labels.merchantIsolationNote}</p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-sm font-medium text-white"
          onClick={() => setCreateOpen((value) => !value)}
          aria-expanded={createOpen}
        >
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-white/15">
            <MediaIcon className="size-3.5" aria-hidden />
          </span>
          {labels.createTitle}
        </button>
      </header>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: labels.title, value: kpiTotal },
          { label: labels.publishInternal, value: kpiPublished },
          { label: labels.createTitle, value: kpiDraft },
          { label: labels.archive, value: kpiArchived },
        ].map((metric) => (
          <div key={metric.label} className={`${PlatformLayoutClasses.card} !p-4`}>
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                <MediaIcon className="size-4" aria-hidden />
              </span>
              <div>
                <dt className="text-xs font-medium text-slate-500">{metric.label}</dt>
                <dd className="text-2xl font-semibold text-slate-900">{metric.value}</dd>
              </div>
            </div>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2">
        <input
          className="min-h-10 min-w-[12rem] flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={labels.fieldTitle}
          aria-label={labels.fieldTitle}
        />
        <select
          className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label={labels.status}
        >
          <option value="all">{labels.status}</option>
          {(
            [
              "draft",
              "preview",
              "published_internal",
              "published_public",
              "archived",
            ] as const
          ).map((status) => (
            <option key={status} value={status}>
              {labelKompisKnowledgeVideoStatus(status, locale)}
            </option>
          ))}
        </select>
        <select
          className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm"
          value={audienceFilter}
          onChange={(event) => setAudienceFilter(event.target.value)}
          aria-label={audiencesGroupLabel}
        >
          <option value="all">{audiencesGroupLabel}</option>
          {Object.entries(audienceLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {createOpen ? (
      <section className={PlatformLayoutClasses.card}>
        <h3 className="font-semibold text-slate-900">{labels.createTitle}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 ${
              source === "youtube_id"
                ? "border-emerald-500 bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                : PlatformLayoutClasses.tabIdle
            }`}
            aria-pressed={source === "youtube_id"}
            onClick={() => setSource("youtube_id")}
          >
            {labels.sourceYoutube}
          </button>
          <button
            type="button"
            className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 ${
              source === "upload_mp4"
                ? "border-emerald-500 bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                : PlatformLayoutClasses.tabIdle
            }`}
            aria-pressed={source === "upload_mp4"}
            onClick={() => setSource("upload_mp4")}
          >
            {labels.sourceUpload}
          </button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="text-xs text-slate-500">{labels.fieldTitle}</span>
            <input
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          {source === "youtube_id" ? (
            <label className="text-sm">
              <span className="text-xs text-slate-500">{labels.fieldYoutubeId}</span>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                value={youtubeId}
                onChange={(event) => setYoutubeId(event.target.value)}
                maxLength={11}
              />
            </label>
          ) : storageEnabled ? (
            <label className="text-sm">
              <span className="text-xs text-slate-500">{labels.sourceUpload}</span>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                type="file"
                accept="video/mp4,.mp4"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (!file) {
                    setMp4File(null);
                    return;
                  }
                  if (file.size > KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES) {
                    setValidationError(`${labels.validationError}: invalid_size`);
                    setMp4File(null);
                    return;
                  }
                  if (file.type && file.type !== "video/mp4") {
                    setValidationError(`${labels.validationError}: invalid_mime`);
                    setMp4File(null);
                    return;
                  }
                  setValidationError(null);
                  setMp4File(file);
                }}
              />
            </label>
          ) : (
            <p className="self-end text-xs text-slate-500">{labels.uploadProgress}</p>
          )}
        </div>
        <label className="mt-3 block text-sm">
          <span className="text-xs text-slate-500">{labels.fieldDescription}</span>
          <textarea
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <div className="mt-3">
          <PlatformKompisAudiencePicker
            labels={audienceLabels}
            selected={audiences}
            onChange={setAudiences}
            groupLabel={audiencesGroupLabel}
          />
          <p className="mt-1 text-xs text-slate-500">{labels.previewAudiences}</p>
        </div>
        <fieldset className="mt-3">
          <legend className="text-xs font-medium text-slate-600">{labels.fieldLocales}</legend>
          <p className="mt-1 text-[11px] text-slate-500">{labels.localesHint}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LOCALE_OPTIONS.map((code) => {
              const checked = locales.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  className={`inline-flex min-h-9 items-center rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ${
                    checked
                      ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                      : PlatformLayoutClasses.tabIdle
                  }`}
                  aria-pressed={checked}
                  onClick={() => {
                    setLocales((prev) =>
                      checked ? prev.filter((item) => item !== code) : [...prev, code],
                    );
                  }}
                >
                  {labelKompisKnowledgeVideoLocale(code, locale)}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="mt-3 space-y-3">
          <fieldset>
            <legend className="text-xs font-medium text-slate-600">{labels.fieldProductRefs}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRODUCT_REF_OPTIONS.map((ref) => {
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
                    {labelKompisKnowledgeVideoProductRef(ref, locale)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-xs font-medium text-slate-600">{labels.fieldPanelRefs}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PANEL_REF_OPTIONS.map((ref) => {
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
        {validationError ? <p className="mt-2 text-sm text-red-700">{validationError}</p> : null}
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !title.trim()}
            className="rounded-lg bg-violet-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            onClick={() => void handleCreate()}
          >
            {labels.createTitle}
          </button>
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            onClick={() => {
              setTitle("");
              setDescription("");
              setYoutubeId("");
              setMp4File(null);
              setAudiences([]);
              setLocales([...LOCALE_OPTIONS]);
              setProductRefs([]);
              setPanelRefs([]);
              setValidationError(null);
              setCreateOpen(false);
            }}
          >
            {labels.cancel}
          </button>
        </div>
      </section>
      ) : null}

      {visibleItems.length === 0 ? (
        <PlatformEmptyState
          title={labels.emptyTitle}
          message={`${labels.emptyBody} ${labels.emptyCta}`}
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((video) => (
            <KompisKnowledgeVideoCard
              key={video.id}
              video={video}
              labels={labels}
              audienceLabels={audienceLabels}
              audiencesGroupLabel={audiencesGroupLabel}
              locale={locale}
              busy={busy}
            onUpdateTargeting={({
              audiences: nextAudiences,
              locales: nextLocales,
              productRefs: nextProducts,
              panelRefs: nextPanels,
            }) =>
              void runAction({
                action: "update_targeting",
                id: video.id,
                audiences: nextAudiences,
                locales: nextLocales,
                product_refs: nextProducts,
                panel_refs: nextPanels,
              })
            }
            onSetPreview={() => void runAction({ action: "set_preview", id: video.id })}
            onPublishInternal={() =>
              void runAction({
                action: "publish_internal",
                id: video.id,
                audiences: video.audiences,
              })
            }
            onApprovePublic={() =>
              void runAction({
                action: "approve_public",
                id: video.id,
              })
            }
            onPublishPublic={() =>
              void runAction({
                action: "publish_public",
                id: video.id,
                audiences: video.audiences,
              })
            }
            onArchive={() => void runAction({ action: "archive", id: video.id })}
          />
          ))}
        </div>
      )}
    </div>
  );
}
