/**
 * Platform Kompis Knowledge Video contract (Agent 5).
 * Admin surface: Platform Knowledge Center only.
 * APP / Growth Partners consume via authorized read APIs — Agent 2 / Agent 4 own shell integration.
 * Persistence requires separate SQL YES — runtime fails closed until applied.
 */
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";

export const KOMPIS_KNOWLEDGE_VIDEO_STATUSES = [
  "draft",
  "preview",
  "published_internal",
  "published_public",
  "archived",
  "rejected",
] as const;

export type KompisKnowledgeVideoStatus = (typeof KOMPIS_KNOWLEDGE_VIDEO_STATUSES)[number];

export const KOMPIS_KNOWLEDGE_VIDEO_SOURCES = ["upload_mp4", "youtube_id"] as const;
export type KompisKnowledgeVideoSource = (typeof KOMPIS_KNOWLEDGE_VIDEO_SOURCES)[number];

export type KompisKnowledgeVideoAudience = PlatformKompisAudience;

export type KompisKnowledgeVideo = {
  id: string;
  title: string;
  description: string;
  status: KompisKnowledgeVideoStatus;
  source: KompisKnowledgeVideoSource;
  /** YouTube video id only — never arbitrary embed HTML. */
  youtubeVideoId: string | null;
  /** Private storage object path — never a public bucket URL. */
  storagePath: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  audiences: readonly KompisKnowledgeVideoAudience[];
  productRefs: readonly string[];
  panelRefs: readonly string[];
  programScope: string | null;
  locales: readonly string[];
  captionLocales: readonly string[];
  versionLabel: string;
  ownerLabel: string;
  publicPublishApproved: boolean;
  updatedAt: string;
  publishedAt: string | null;
};

export type KompisKnowledgeVideoListResult =
  | { ok: true; items: KompisKnowledgeVideo[]; persistenceEnabled: boolean }
  | { ok: false; error: "unauthorized" | "persistence_required" | "failed"; message?: string };

/** Youtube video IDs are 11 chars [A-Za-z0-9_-]. */
export const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

export const KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MiB soft cap (SQL YES may tighten)
export const KOMPIS_KNOWLEDGE_VIDEO_ALLOWED_MIME = ["video/mp4"] as const;
