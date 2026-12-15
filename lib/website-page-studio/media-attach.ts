/**
 * Attach / replace tenant-scoped media on Page Studio documents.
 * Reuses existing asset paths — no parallel media store.
 */

import type { WebsitePageDocument, WebsitePageMediaRef } from "./types";
import { validateWebsitePageMediaForTenant } from "./media";
import { sanitizeWebsitePageDocument } from "./schema";

export function attachWebsitePageMedia(input: {
  document: WebsitePageDocument;
  media: readonly WebsitePageMediaRef[];
  replace?: boolean;
}):
  | { ok: true; document: WebsitePageDocument }
  | { ok: false; errorCode: string; detail: string } {
  const nextMedia = input.replace
    ? [...input.media]
    : [...input.document.media, ...input.media].slice(0, 40);

  const validated = validateWebsitePageMediaForTenant({
    organizationId: input.document.organizationId,
    media: nextMedia,
  });
  if (!validated.ok) {
    return {
      ok: false,
      errorCode: validated.errorCode,
      detail: validated.detail,
    };
  }

  const sanitized = sanitizeWebsitePageDocument({
    ...input.document,
    media: validated.media,
    revision: input.document.revision + 1,
    updatedAtIso: new Date().toISOString(),
  });
  if (!sanitized.ok) {
    return {
      ok: false,
      errorCode: sanitized.errorCode,
      detail: sanitized.detail,
    };
  }
  return { ok: true, document: sanitized.document };
}

export function removeWebsitePageMedia(input: {
  document: WebsitePageDocument;
  assetId: string;
}):
  | { ok: true; document: WebsitePageDocument }
  | { ok: false; errorCode: string; detail: string } {
  const assetId = input.assetId.trim();
  if (!assetId) {
    return {
      ok: false,
      errorCode: "asset_required",
      detail: "Asset id is required.",
    };
  }
  // Soft-remove from draft only — no ordinary hard-delete of published assets.
  const remaining = input.document.media.filter((m) => m.assetId !== assetId);
  return attachWebsitePageMedia({
    document: input.document,
    media: remaining,
    replace: true,
  });
}
