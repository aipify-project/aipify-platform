import { parsePlatformKompisAudiences } from "@/lib/platform-kompis/audiences";
import {
  KOMPIS_KNOWLEDGE_VIDEO_SOURCES,
  KOMPIS_KNOWLEDGE_VIDEO_STATUSES,
  type KompisKnowledgeVideo,
  type KompisKnowledgeVideoSource,
  type KompisKnowledgeVideoStatus,
} from "./types";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function asStatus(value: unknown): KompisKnowledgeVideoStatus | null {
  return typeof value === "string" &&
    (KOMPIS_KNOWLEDGE_VIDEO_STATUSES as readonly string[]).includes(value)
    ? (value as KompisKnowledgeVideoStatus)
    : null;
}

function asSource(value: unknown): KompisKnowledgeVideoSource | null {
  return typeof value === "string" &&
    (KOMPIS_KNOWLEDGE_VIDEO_SOURCES as readonly string[]).includes(value)
    ? (value as KompisKnowledgeVideoSource)
    : null;
}

export function parseKompisKnowledgeVideo(raw: unknown): KompisKnowledgeVideo | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = asString(row.id || row.video_id);
  const title = asString(row.title);
  const status = asStatus(row.status);
  const source = asSource(row.source);
  if (!id || !title || !status || !source) return null;

  return {
    id,
    title,
    description: asString(row.description),
    status,
    source,
    youtubeVideoId: asNullableString(row.youtube_video_id ?? row.youtubeVideoId),
    storagePath: asNullableString(row.storage_path ?? row.storagePath),
    thumbnailUrl: asNullableString(row.thumbnail_url ?? row.thumbnailUrl),
    durationSeconds: asNullableNumber(row.duration_seconds ?? row.durationSeconds),
    audiences: parsePlatformKompisAudiences(row.audiences),
    productRefs: asStringArray(row.product_refs ?? row.productRefs),
    panelRefs: asStringArray(row.panel_refs ?? row.panelRefs),
    programScope: asNullableString(row.program_scope ?? row.programScope),
    locales: asStringArray(row.locales),
    captionLocales: asStringArray(row.caption_locales ?? row.captionLocales),
    versionLabel: asString(row.version_label ?? row.versionLabel) || "1",
    ownerLabel: asString(row.owner_label ?? row.ownerLabel) || "platform",
    publicPublishApproved: row.public_publish_approved === true || row.publicPublishApproved === true,
    updatedAt: asString(row.updated_at ?? row.updatedAt) || new Date(0).toISOString(),
    publishedAt: asNullableString(row.published_at ?? row.publishedAt),
  };
}

export function parseKompisKnowledgeVideoList(raw: unknown): KompisKnowledgeVideo[] {
  if (!raw) return [];
  const rows = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && Array.isArray((raw as { items?: unknown }).items)
      ? ((raw as { items: unknown[] }).items)
      : [];
  return rows
    .map((row) => parseKompisKnowledgeVideo(row))
    .filter((row): row is KompisKnowledgeVideo => row !== null);
}
