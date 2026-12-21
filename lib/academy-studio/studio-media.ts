/**
 * Academy Studio chapter image storage contract.
 * Bucket creation is protected SQL. Ordinary upload fail-closes until that pack is applied.
 */

import { detectProductMediaMime, validateProductMediaBytes } from "@/lib/product-catalog/product-media-bytes";

export const ACADEMY_STUDIO_MEDIA_BUCKET = "academy-studio-media" as const;
export const ACADEMY_STUDIO_MEDIA_MAX_BYTES = 2 * 1024 * 1024;
export const ACADEMY_STUDIO_MEDIA_PATH =
  /^courses\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-z0-9-]{8,64}\.(png|jpg|jpeg|webp)$/;

export function academyStudioMediaObjectPath(courseId: string, objectId: string, ext: string): string {
  return `courses/${courseId}/${objectId}.${ext}`;
}

export function parseAcademyStudioMediaObject(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return ACADEMY_STUDIO_MEDIA_PATH.test(trimmed) ? trimmed : null;
}

export function academyStudioMediaCourseId(objectPath: string): string | null {
  const match = objectPath.match(
    /^courses\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\//,
  );
  return match?.[1] ?? null;
}

export function academyStudioMediaPublicPath(objectPath: string): string {
  return `/api/academy-studio/media?object=${encodeURIComponent(objectPath)}`;
}

export function academyStudioMediaAbsoluteUrl(origin: string, objectPath: string): string {
  return `${origin.replace(/\/$/, "")}${academyStudioMediaPublicPath(objectPath)}`;
}

export function validateAcademyStudioMediaBytes(bytes: Uint8Array, declaredMime: string) {
  const detected = detectProductMediaMime(bytes);
  const mime = declaredMime.trim() || detected || "";
  return validateProductMediaBytes(bytes, mime);
}

export function academyStudioMediaExtension(mime: string): "png" | "jpg" | "webp" | null {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return null;
}

export { detectProductMediaMime };
