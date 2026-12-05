"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import {
  labelKompisKnowledgeVideoLocale,
  labelKompisKnowledgeVideoPanelRef,
  labelKompisKnowledgeVideoProductRef,
  labelKompisKnowledgeVideoSource,
  labelKompisKnowledgeVideoStatus,
  listKompisKnowledgeVideoCaptionLocales,
  listKompisKnowledgeVideoPanelRefs,
  listKompisKnowledgeVideoProductRefs,
  type KompisKnowledgeVideo,
  type KompisKnowledgeVideoAdminLabels,
} from "@/lib/platform-kompis-knowledge-video";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import { formatDateTime } from "@/lib/i18n/format-date";

type KompisKnowledgeVideoCardProps = {
  video: KompisKnowledgeVideo;
  labels: KompisKnowledgeVideoAdminLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  locale: string;
  busy?: boolean;
  onPublishInternal?: () => void;
  onApprovePublic?: () => void;
  onPublishPublic?: () => void;
  onArchive?: () => void;
  onSetPreview?: () => void;
  onUpdateTargeting?: (input: {
    audiences: PlatformKompisAudience[];
    locales: string[];
    productRefs: string[];
    panelRefs: string[];
  }) => void;
};

function formatDuration(seconds: number | null, unavailable: string): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return unavailable;
  const mins = Math.floor(seconds / 60);
  const rem = Math.floor(seconds % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function statusKind(status: KompisKnowledgeVideo["status"]): AipifyStatusKind {
  switch (status) {
    case "published_internal":
    case "published_public":
      return "verified";
    case "preview":
      return "waiting";
    case "draft":
      return "information";
    case "archived":
      return "completed";
    case "rejected":
      return "needs_attention";
    default:
      return "information";
  }
}

type AuditEvent = {
  id: string;
  eventType: string;
  summary: string;
  createdAt: string;
};

function RefChipPicker({
  options,
  selected,
  onChange,
  label,
  formatOption,
}: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  label: string;
  formatOption: (ref: string) => string;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-slate-600">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((ref) => {
          const active = selected.includes(ref);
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
                onChange(
                  active ? selected.filter((item) => item !== ref) : [...selected, ref],
                )
              }
            >
              {formatOption(ref)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function KompisKnowledgeVideoCard({
  video,
  labels,
  audienceLabels,
  audiencesGroupLabel,
  locale,
  busy = false,
  onPublishInternal,
  onApprovePublic,
  onPublishPublic,
  onArchive,
  onSetPreview,
  onUpdateTargeting,
}: KompisKnowledgeVideoCardProps) {
  const PlayIcon = AIPIFY_ICONS["comm.media"].component;
  const statusLabel = labelKompisKnowledgeVideoStatus(video.status, locale);
  const sourceLabel = labelKompisKnowledgeVideoSource(video.source, locale);
  const localeOptions = useMemo(() => [...listKompisKnowledgeVideoCaptionLocales()], []);
  const productOptions = useMemo(() => listKompisKnowledgeVideoProductRefs(), []);
  const panelOptions = useMemo(() => listKompisKnowledgeVideoPanelRefs(), []);
  const [editAudiences, setEditAudiences] = useState<PlatformKompisAudience[]>([
    ...video.audiences,
  ]);
  const [editLocales, setEditLocales] = useState<string[]>(
    video.locales.length > 0 ? [...video.locales] : [...localeOptions],
  );
  const [editProducts, setEditProducts] = useState<string[]>([...video.productRefs]);
  const [editPanels, setEditPanels] = useState<string[]>([...video.panelRefs]);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<AuditEvent[]>([]);
  const [historyError, setHistoryError] = useState(false);

  useEffect(() => {
    setEditAudiences([...video.audiences]);
    setEditLocales(video.locales.length > 0 ? [...video.locales] : [...localeOptions]);
    setEditProducts([...video.productRefs]);
    setEditPanels([...video.panelRefs]);
  }, [localeOptions, video]);

  const openPreview = useCallback(async () => {
    if (video.source === "youtube_id" && video.youtubeVideoId) {
      window.open(
        `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    if (!video.storagePath) return;
    setPreviewBusy(true);
    try {
      const res = await fetch("/api/platform-kompis-knowledge-video/signed-playback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          video_id: video.id,
          workspace: "platform",
          locale,
        }),
      });
      const json = (await res.json()) as { signedUrl?: string | null };
      if (res.ok && json.signedUrl) {
        window.open(json.signedUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setPreviewBusy(false);
    }
  }, [locale, video]);

  const loadHistory = useCallback(async () => {
    setHistoryError(false);
    try {
      const res = await fetch(
        `/api/platform-kompis-knowledge-video/audit?video_id=${encodeURIComponent(video.id)}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as { events?: AuditEvent[] };
      setHistory(Array.isArray(json.events) ? json.events : []);
      if (!res.ok) setHistoryError(true);
    } catch {
      setHistory([]);
      setHistoryError(true);
    }
  }, [video.id]);

  return (
    <article className={`${PlatformLayoutClasses.card} !p-4`}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-40">
          {video.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- operator thumbnails may be signed URLs
            <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                <PlayIcon className="size-5" aria-hidden />
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900">{video.title}</h3>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                {video.description.trim() ? video.description : labels.noDescription}
              </p>
            </div>
            <AipifyStatusBadge kind={statusKind(video.status)} label={statusLabel} />
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-500">
            <span>{sourceLabel}</span>
            <span>
              {labels.duration}: {formatDuration(video.durationSeconds, labels.durationUnavailable)}
            </span>
            <span>
              {labels.versionLabel}: {video.versionLabel}
            </span>
            <span>
              {labels.fieldLocales}:{" "}
              {(video.locales.length ? video.locales : localeOptions).join(", ")}
            </span>
            {video.publishedAt ? (
              <span>
                {labels.publishedAt}: {formatDateTime(video.publishedAt, locale)}
              </span>
            ) : null}
            <span>
              {labels.updatedAt}: {formatDateTime(video.updatedAt, locale)}
            </span>
          </div>
        </div>
      </div>

      {onUpdateTargeting && video.status !== "archived" ? (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <PlatformKompisAudiencePicker
            labels={audienceLabels}
            selected={editAudiences}
            onChange={setEditAudiences}
            groupLabel={audiencesGroupLabel}
          />
          <fieldset>
            <legend className="text-xs font-medium text-slate-600">{labels.fieldLocales}</legend>
            <p className="mt-1 text-[11px] text-slate-500">{labels.localesHint}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {localeOptions.map((code) => {
                const checked = editLocales.includes(code);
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
                    onClick={() =>
                      setEditLocales((prev) =>
                        checked ? prev.filter((item) => item !== code) : [...prev, code],
                      )
                    }
                  >
                    {labelKompisKnowledgeVideoLocale(code, locale)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <RefChipPicker
            label={labels.fieldProductRefs}
            options={productOptions}
            selected={editProducts}
            onChange={setEditProducts}
            formatOption={(ref) => labelKompisKnowledgeVideoProductRef(ref, locale)}
          />
          <RefChipPicker
            label={labels.fieldPanelRefs}
            options={panelOptions}
            selected={editPanels}
            onChange={setEditPanels}
            formatOption={(ref) => labelKompisKnowledgeVideoPanelRef(ref)}
          />
          <button
            type="button"
            disabled={busy || editAudiences.length === 0 || editLocales.length === 0}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
            onClick={() =>
              onUpdateTargeting({
                audiences: editAudiences,
                locales: editLocales,
                productRefs: editProducts,
                panelRefs: editPanels,
              })
            }
          >
            {labels.updateTargeting}
          </button>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || previewBusy}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
          onClick={() => void openPreview()}
        >
          {labels.openPreview}
        </button>
        {video.status === "draft" && onSetPreview ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
            onClick={onSetPreview}
          >
            {labels.setPreview}
          </button>
        ) : null}
        {video.status !== "published_internal" &&
        video.status !== "published_public" &&
        video.status !== "archived" ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            onClick={onPublishInternal}
          >
            {labels.publishInternal}
          </button>
        ) : null}
        {!video.publicPublishApproved && video.status !== "published_public" && video.status !== "archived" ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
            onClick={onApprovePublic}
            title={labels.publicRequiresApproval}
          >
            {labels.approvePublic}
          </button>
        ) : null}
        {video.status !== "published_public" && video.status !== "archived" ? (
          <button
            type="button"
            disabled={busy || !video.publicPublishApproved}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
            onClick={onPublishPublic}
            title={labels.publicRequiresApproval}
          >
            {labels.publishPublic}
          </button>
        ) : null}
        {video.status !== "archived" ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
            onClick={onArchive}
          >
            {labels.archive}
          </button>
        ) : null}
        <button
          type="button"
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          onClick={() => {
            const next = !historyOpen;
            setHistoryOpen(next);
            if (next) void loadHistory();
          }}
        >
          {labels.publicationHistory}
        </button>
      </div>

      {historyOpen ? (
        <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <h4 className="text-xs font-semibold text-slate-800">{labels.publicationHistory}</h4>
          {historyError ? (
            <p className="mt-2 text-xs text-slate-600">{labels.historyUnavailable}</p>
          ) : history.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">{labels.historyEmpty}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {history.map((event) => (
                <li key={event.id} className="text-xs text-slate-700">
                  <span className="font-medium">{event.eventType}</span>
                  {" · "}
                  {event.summary}
                  {" · "}
                  {event.createdAt ? formatDateTime(event.createdAt, locale) : labels.durationUnavailable}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </article>
  );
}
