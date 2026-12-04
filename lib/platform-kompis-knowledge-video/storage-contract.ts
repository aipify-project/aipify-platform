/**
 * Private storage contract for Kompis knowledge videos.
 * Bucket inactive until SQL YES + PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_STORAGE_ENABLED=true.
 * Never put large video binaries in Git.
 */

import { KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES } from "./types";

export const KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET = "kompis-knowledge-videos" as const;

/** Short-lived playback / download URLs after authorization — never exceed 120s. */
export const KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS = 120;

export const KOMPIS_KNOWLEDGE_VIDEO_PATH_PREFIX = "videos/" as const;

/** Policy-aligned path: videos/{uuid}/{version}/{safe}.mp4 */
const STORAGE_OBJECT_PATH_RE =
  /^videos\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,64}\/[A-Za-z0-9._-]{1,128}\.mp4$/i;

export function isKompisKnowledgeVideoStorageEnabled(): boolean {
  return process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_STORAGE_ENABLED === "true";
}

export function isKompisKnowledgeVideoPath(path: string): boolean {
  if (!path || path.includes("..") || path.startsWith("/") || path.includes("//")) {
    return false;
  }
  if (!path.startsWith(KOMPIS_KNOWLEDGE_VIDEO_PATH_PREFIX)) return false;
  if (!/\.mp4$/i.test(path)) return false;
  if (!/^videos\/[a-zA-Z0-9/_-]{8,240}\.mp4$/i.test(path)) return false;
  return STORAGE_OBJECT_PATH_RE.test(path);
}

export function sanitizeKompisKnowledgeVideoFilename(raw: string): string | null {
  const base = raw.trim().split(/[/\\]/).pop() ?? "";
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, "_").replace(/_+/g, "_");
  if (!cleaned || cleaned.length > 120) return null;
  if (!/\.mp4$/i.test(cleaned)) return null;
  if (/\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$/i.test(cleaned)) return null;
  return cleaned;
}

export function buildKompisKnowledgeVideoStoragePath(input: {
  videoId: string;
  versionLabel?: string;
  filename: string;
}): string | null {
  if (!/^[0-9a-f-]{36}$/i.test(input.videoId)) return null;
  const version = (input.versionLabel ?? "v1").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 64);
  const safe = sanitizeKompisKnowledgeVideoFilename(input.filename);
  if (!version || !safe) return null;
  const path = `videos/${input.videoId.toLowerCase()}/${version}/${safe}`;
  return isKompisKnowledgeVideoPath(path) ? path : null;
}

export const KOMPIS_KNOWLEDGE_VIDEO_STORAGE_CONTRACT = {
  bucket: KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
  private: true as const,
  signedUrlTtlSeconds: KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
  pathPrefix: KOMPIS_KNOWLEDGE_VIDEO_PATH_PREFIX,
  allowedMime: ["video/mp4"] as const,
  publicBucketForbidden: true as const,
  arbitraryEmbedHtmlForbidden: true as const,
  registerRpc: "register_kompis_knowledge_video_storage_path",
  sqlCandidatePrepared:
    "docs/platform/sql-candidates/kompis_knowledge_video_private_storage_v1.sql",
  sqlCandidateExecutable:
    "docs/platform/sql-candidates/kompis_knowledge_video_private_storage_executable_v1.sql",
  maxUploadBytes: KOMPIS_KNOWLEDGE_VIDEO_MAX_UPLOAD_BYTES,
} as const;
