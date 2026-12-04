"use client";

import { AIPIFY_ICONS } from "@/lib/design/icons";
import {
  labelKompisKnowledgeVideoSource,
  labelKompisKnowledgeVideoStatus,
  type KompisKnowledgeVideo,
  type KompisKnowledgeVideoAdminLabels,
} from "@/lib/platform-kompis-knowledge-video";

type KompisKnowledgeVideoCardProps = {
  video: KompisKnowledgeVideo;
  labels: KompisKnowledgeVideoAdminLabels;
  locale: string;
  busy?: boolean;
  onPublishInternal?: () => void;
  onPublishPublic?: () => void;
  onArchive?: () => void;
};

function formatDuration(seconds: number | null, label: string): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const rem = Math.floor(seconds % 60);
  return `${label}: ${mins}:${String(rem).padStart(2, "0")}`;
}

export function KompisKnowledgeVideoCard({
  video,
  labels,
  locale,
  busy = false,
  onPublishInternal,
  onPublishPublic,
  onArchive,
}: KompisKnowledgeVideoCardProps) {
  const PlayIcon = AIPIFY_ICONS["comm.media"].component;
  const statusLabel = labelKompisKnowledgeVideoStatus(video.status, locale);
  const sourceLabel = labelKompisKnowledgeVideoSource(video.source, locale);

  return (
    <article className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100">
        {video.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- operator thumbnails may be signed URLs
          <img
            src={video.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400">
            <PlayIcon className="size-6" aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900">{video.title}</h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{video.description || "—"}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700">
            <PlayIcon className="size-3.5" aria-hidden />
            <span className="sr-only">{labels.status}</span>
            {statusLabel}
          </span>
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-500">
          <span>{sourceLabel}</span>
          <span>{formatDuration(video.durationSeconds, labels.duration)}</span>
          <span>v{video.versionLabel}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {video.status !== "published_internal" && video.status !== "published_public" ? (
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              onClick={onPublishInternal}
            >
              {labels.publishInternal}
            </button>
          ) : null}
          {video.status !== "published_public" ? (
            <button
              type="button"
              disabled={busy}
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
        </div>
      </div>
    </article>
  );
}
