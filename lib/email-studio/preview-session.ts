/**
 * Short-lived full-page draft preview — server memory only, no public draft storage.
 * Tokens expire quickly; HTML is noindex.
 */

import { randomUUID } from "node:crypto";
import type { EmailStudioDraft } from "./types";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";

export const EMAIL_STUDIO_FULL_PREVIEW_TTL_MS = 10 * 60 * 1000;

type PreviewEntry = {
  organizationId: string;
  draft: EmailStudioDraft;
  branding: SalesPartnerWhiteLabelBranding | null;
  expiresAt: number;
};

const store = new Map<string, PreviewEntry>();

function prune(now = Date.now()) {
  for (const [id, row] of store) {
    if (row.expiresAt <= now) store.delete(id);
  }
}

export function createEmailStudioFullPreviewSession(input: {
  organizationId: string;
  draft: EmailStudioDraft;
  branding?: SalesPartnerWhiteLabelBranding | null;
}): { token: string; expiresAt: number; ttlMs: number } {
  prune();
  const token = randomUUID();
  const expiresAt = Date.now() + EMAIL_STUDIO_FULL_PREVIEW_TTL_MS;
  store.set(token, {
    organizationId: input.organizationId,
    draft: input.draft,
    branding: input.branding ?? null,
    expiresAt,
  });
  return { token, expiresAt, ttlMs: EMAIL_STUDIO_FULL_PREVIEW_TTL_MS };
}

export function readEmailStudioFullPreviewSession(input: {
  token: string;
  organizationId: string;
}): PreviewEntry | null {
  prune();
  const row = store.get(input.token);
  if (!row) return null;
  if (row.organizationId !== input.organizationId) return null;
  if (row.expiresAt <= Date.now()) {
    store.delete(input.token);
    return null;
  }
  return row;
}
