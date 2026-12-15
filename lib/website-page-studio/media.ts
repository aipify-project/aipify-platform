/**
 * Tenant-scoped media refs for Page Studio V2.
 * Reuses existing asset paths — no new media store or hotlinked uploads.
 */

import { containsForbiddenWebsiteMarkup } from "@/lib/website-cms/schema";
import type { WebsitePageMediaRef } from "./types";
import { sanitizeMediaRefs } from "./schema";

export type WebsitePageMediaValidation =
  | { ok: true; media: readonly WebsitePageMediaRef[] }
  | { ok: false; errorCode: string; detail: string };

/**
 * Validate media refs for a tenant. Paths must be relative tenant assets
 * under approved prefixes; no external URLs, data URIs, or traversal.
 */
export function validateWebsitePageMediaForTenant(input: {
  organizationId: string;
  media: unknown;
  allowedPrefixes?: readonly string[];
}): WebsitePageMediaValidation {
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    return {
      ok: false,
      errorCode: "organization_required",
      detail: "Tenant organization is required for media.",
    };
  }

  const prefixes = input.allowedPrefixes?.length
    ? input.allowedPrefixes
    : ([
        `/media/${organizationId}/`,
        `/assets/${organizationId}/`,
        `/branding/`,
      ] as const);

  const sanitized = sanitizeMediaRefs(input.media);
  for (const item of sanitized) {
    if (containsForbiddenWebsiteMarkup(item.altText)) {
      return {
        ok: false,
        errorCode: "forbidden_markup",
        detail: "Media alt text contains disallowed markup.",
      };
    }
    const allowed = prefixes.some((prefix) => item.srcPath.startsWith(prefix));
    if (!allowed) {
      return {
        ok: false,
        errorCode: "media_path_denied",
        detail: "Media path is outside tenant-scoped asset prefixes.",
      };
    }
  }

  return { ok: true, media: sanitized };
}
