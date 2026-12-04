/**
 * Private storage contract for Kompis knowledge videos.
 * Bucket remains inactive until SQL YES creates it and operators enable persistence.
 * Never put large video binaries in Git.
 */

export const KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET = "kompis-knowledge-videos" as const;

/** Short-lived playback / download URLs after authorization. */
export const KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS = 120;

export const KOMPIS_KNOWLEDGE_VIDEO_PATH_PREFIX = "videos/" as const;

export function isKompisKnowledgeVideoPath(path: string): boolean {
  if (!path || path.includes("..") || path.startsWith("/") || path.includes("//")) {
    return false;
  }
  if (!path.startsWith(KOMPIS_KNOWLEDGE_VIDEO_PATH_PREFIX)) return false;
  if (!/\.mp4$/i.test(path)) return false;
  return /^videos\/[a-zA-Z0-9/_-]{8,240}\.mp4$/i.test(path);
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
  maxUploadBytes: 209715200,
} as const;
