import {
  KOMPIS_KNOWLEDGE_VIDEO_ALLOWED_MIME,
  KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES,
  YOUTUBE_VIDEO_ID_PATTERN,
  type KompisKnowledgeVideoSource,
} from "./types";

export function isValidYoutubeVideoId(value: string): boolean {
  return YOUTUBE_VIDEO_ID_PATTERN.test(value.trim());
}

export function validateKompisKnowledgeVideoUpload(input: {
  source: KompisKnowledgeVideoSource;
  youtubeVideoId?: string | null;
  mimeType?: string | null;
  byteSize?: number | null;
}): { ok: true } | { ok: false; reason: string } {
  if (input.source === "youtube_id") {
    if (!input.youtubeVideoId || !isValidYoutubeVideoId(input.youtubeVideoId)) {
      return { ok: false, reason: "invalid_youtube_video_id" };
    }
    return { ok: true };
  }
  if (input.source === "upload_mp4") {
    if (!input.mimeType || !(KOMPIS_KNOWLEDGE_VIDEO_ALLOWED_MIME as readonly string[]).includes(input.mimeType)) {
      return { ok: false, reason: "invalid_mime" };
    }
    if (
      typeof input.byteSize !== "number" ||
      !Number.isFinite(input.byteSize) ||
      input.byteSize <= 0 ||
      input.byteSize > KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES
    ) {
      return { ok: false, reason: "invalid_size" };
    }
    return { ok: true };
  }
  return { ok: false, reason: "invalid_source" };
}
