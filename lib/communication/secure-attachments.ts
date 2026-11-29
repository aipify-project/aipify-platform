/**
 * Support/message attachment contract. Upload stays disabled until Core storage,
 * RLS, virus scan, and signed download are applied via a named OWNER YES.
 * Do not reuse Companion or Agent 4 marketing buckets.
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
] as const;
export const COMMUNICATION_ATTACHMENT_SIGNED_URL_TTL_SECONDS = 60;

export function sanitizeCommunicationAttachmentFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export function assertCommunicationAttachmentAllowed(input: {
  mime: string;
  bytes: number;
  filename: string;
}): { ok: true } | { ok: false; error: "upload_disabled" | "too_large" | "type_forbidden" } {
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
  return { ok: true };
}
