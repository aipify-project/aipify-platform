/**
 * Support/message attachment contract.
 * Upload stays disabled until Core storage + membership RLS + malware scan
 * + private bucket are applied via a named OWNER YES with a real scan provider.
 * Do not reuse Companion or Agent 4 marketing buckets. No public bucket.
 */

export const COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED = false as const;
export const COMMUNICATION_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const COMMUNICATION_ATTACHMENT_ALLOWED_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
] as const;
export const COMMUNICATION_ATTACHMENT_FORBIDDEN_MIME = [
  "application/x-executable",
  "application/x-msdownload",
  "application/javascript",
  "text/html",
  "application/x-sh",
  "application/x-bat",
  "application/zip",
] as const;
export const COMMUNICATION_ATTACHMENT_SIGNED_URL_TTL_SECONDS = 60;

/** Scan lifecycle — fail closed. Never expose download while pending/infected. */
export const COMMUNICATION_ATTACHMENT_SCAN_STATES = [
  "pending",
  "clean",
  "infected",
  "scan_unavailable",
  "quarantined",
] as const;

export type CommunicationAttachmentScanState =
  (typeof COMMUNICATION_ATTACHMENT_SCAN_STATES)[number];

export const COMMUNICATION_ATTACHMENT_RETENTION_DAYS = 90;

export const COMMUNICATION_ATTACHMENTS_SQL_CANDIDATE =
  "docs/sql-candidates/20261129_communication_attachments_storage_scan_v8.sql" as const;

export const COMMUNICATION_ATTACHMENTS_STORAGE_INTENT_V7_SHA =
  "e6d7b227fdc2dd061c6d83a4347d95c2e95c1eec9ae2b65be1eb34f29f816b11" as const;

export function sanitizeCommunicationAttachmentFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export function parseCommunicationAttachmentScanState(
  raw: unknown,
): CommunicationAttachmentScanState {
  if (typeof raw !== "string") return "pending";
  const v = raw.trim().toLowerCase();
  return (COMMUNICATION_ATTACHMENT_SCAN_STATES as readonly string[]).includes(v)
    ? (v as CommunicationAttachmentScanState)
    : "pending";
}

/** Download only when scan is clean. Infected/pending/unavailable → denied. */
export function mayIssueCommunicationAttachmentDownload(
  scanState: CommunicationAttachmentScanState,
): boolean {
  return scanState === "clean";
}

export function assertCommunicationAttachmentAllowed(input: {
  mime: string;
  bytes: number;
  filename: string;
}):
  | { ok: true }
  | {
      ok: false;
      error: "upload_disabled" | "too_large" | "type_forbidden" | "scan_required";
    } {
  if (!COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED) {
    return { ok: false, error: "upload_disabled" };
  }
  if (input.bytes <= 0 || input.bytes > COMMUNICATION_ATTACHMENT_MAX_BYTES) {
    return { ok: false, error: "too_large" };
  }
  const mime = input.mime.trim().toLowerCase();
  if (
    (COMMUNICATION_ATTACHMENT_FORBIDDEN_MIME as readonly string[]).includes(mime) ||
    !(COMMUNICATION_ATTACHMENT_ALLOWED_MIME as readonly string[]).includes(mime)
  ) {
    return { ok: false, error: "type_forbidden" };
  }
  void sanitizeCommunicationAttachmentFilename(input.filename);
  // Real scan provider must be wired before upload_allowed flips true.
  return { ok: false, error: "scan_required" };
}

export function buildCommunicationAttachmentObjectPath(input: {
  companyId: string;
  parentId: string;
  attachmentId: string;
  filename: string;
}): string {
  const safe = sanitizeCommunicationAttachmentFilename(input.filename);
  return `${input.companyId}/${input.parentId}/${input.attachmentId}_${safe}`;
}
