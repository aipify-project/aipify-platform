/**
 * Support guest reply tokens — opaque, time-bounded, not guessable.
 * Never auto-link a guest to an APP account by email equality.
 * Distinct from CSP sales CRM tokens (#383).
 */

import { createHash, randomBytes } from "node:crypto";

export const SUPPORT_GUEST_REPLY_TOKEN_BYTES = 32;
const OPAQUE = /^[A-Za-z0-9_-]{43}$/;

export type SupportGuestReplyTokenRecord = {
  tokenHash: string;
  ticketId: string;
  /** Verified recipient mailbox — never used as tenant join key. */
  recipientEmailNormalized: string;
  expiresAtIso: string;
  createdAtIso: string;
};

export function createSupportGuestReplyToken(): string {
  return randomBytes(SUPPORT_GUEST_REPLY_TOKEN_BYTES).toString("base64url");
}

export function hashSupportGuestReplyToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isOpaqueSupportGuestReplyToken(token: string): boolean {
  return OPAQUE.test(token);
}

export function normalizeSupportRecipientEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@") || trimmed.length > 254) return null;
  if (/\s/.test(trimmed)) return null;
  return trimmed;
}

/** Well-formed BCP47 tag for guest-reply session locale. Malformed values stay empty. */
export function normalizeSupportGuestReplyLocale(
  locale: string | null | undefined,
): string | null {
  const token = (locale ?? "").trim().toLowerCase();
  if (!token || token.length < 2 || token.length > 16) return null;
  return /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(token) ? token : null;
}

/** Guest portal path carries only the opaque token — no email, no ticket id. */
export function buildSupportGuestReplyPath(token: string): string {
  if (!isOpaqueSupportGuestReplyToken(token)) {
    throw new Error("invalid_guest_reply_token");
  }
  return `/support/guest-reply/${token}`;
}

export function inspectSupportGuestReplyToken(input: {
  presentedToken: string;
  stored: SupportGuestReplyTokenRecord;
  now?: Date;
}):
  | { ok: true }
  | { ok: false; reason: "invalid" | "mismatch" | "expired" } {
  if (!isOpaqueSupportGuestReplyToken(input.presentedToken)) {
    return { ok: false, reason: "invalid" };
  }
  const hash = hashSupportGuestReplyToken(input.presentedToken);
  if (hash !== input.stored.tokenHash) return { ok: false, reason: "mismatch" };
  const now = input.now ?? new Date();
  if (Date.parse(input.stored.expiresAtIso) <= now.getTime()) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true };
}

/**
 * Binding rules for activation (documented for SQL later):
 * - hash stored server-side only
 * - ticket_id + recipient email on the row
 * - never resolve tenant by email match across companies
 */
export function supportGuestMustNotAutoLinkAccount(): true {
  return true;
}
