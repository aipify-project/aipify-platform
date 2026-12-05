/**
 * Secure event inbox — signature, replay, dedupe (Phase B).
 * No silent success; forged paid events must fail closed.
 */

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { CicProviderId } from "./types";

export type CicCanonicalEventType =
  | "product_updated"
  | "order_created"
  | "order_paid"
  | "order_refunded"
  | "order_partial_refund"
  | "chargeback"
  | "subscription_renewed"
  | "connection_health";

export type CicEventVerificationResult =
  | "verified"
  | "invalid_signature"
  | "replay"
  | "duplicate"
  | "invalid_payload"
  | "timeout"
  | "unverified";

export type CicEventProcessingStatus =
  | "received"
  | "normalized"
  | "mapped"
  | "handed_off"
  | "held_review"
  | "dead_letter"
  | "ignored";

export type CicInboxEvent = {
  id: string;
  connectionId: string;
  providerId: CicProviderId;
  providerEventId: string;
  canonicalType: CicCanonicalEventType;
  occurredAt: string;
  receivedAt: string;
  schemaVersion: number;
  payloadFingerprint: string;
  verificationResult: CicEventVerificationResult;
  processingStatus: CicEventProcessingStatus;
  correlationId: string;
};

export function fingerprintPayload(rawBody: string): string {
  return createHash("sha256").update(rawBody, "utf8").digest("hex");
}

export function verifyHmacSha256Hex(opts: {
  rawBody: string;
  secret: string;
  signatureHeader: string;
}): boolean {
  if (!opts.secret || !opts.signatureHeader) return false;
  const expected = createHmac("sha256", opts.secret)
    .update(opts.rawBody, "utf8")
    .digest("hex");
  const provided = opts.signatureHeader.replace(/^sha256=/i, "").trim();
  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(provided, "hex");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export type CicDedupeKey = {
  providerId: CicProviderId;
  connectionId: string;
  providerEventId: string;
};

export function cicEventDedupeKey(key: CicDedupeKey): string {
  return `${key.providerId}::${key.connectionId}::${key.providerEventId}`;
}

export function isReplayOrDuplicate(
  seen: ReadonlySet<string>,
  key: CicDedupeKey,
): boolean {
  return seen.has(cicEventDedupeKey(key));
}

/**
 * Admit an inbox event. Unsigned "paid" claims are never verified.
 */
export function admitInboxEvent(input: {
  connectionId: string;
  providerId: CicProviderId;
  providerEventId: string;
  canonicalType: CicCanonicalEventType;
  occurredAt: string;
  rawBody: string;
  signatureValid: boolean;
  seenKeys: ReadonlySet<string>;
  correlationId: string;
  nowIso?: string;
}): { ok: true; event: CicInboxEvent } | { ok: false; reason: CicEventVerificationResult } {
  const dedupe: CicDedupeKey = {
    providerId: input.providerId,
    connectionId: input.connectionId,
    providerEventId: input.providerEventId,
  };
  if (isReplayOrDuplicate(input.seenKeys, dedupe)) {
    return { ok: false, reason: "duplicate" };
  }
  if (!input.providerEventId.trim()) {
    return { ok: false, reason: "invalid_payload" };
  }
  const paidLike =
    input.canonicalType === "order_paid" ||
    input.canonicalType === "subscription_renewed";
  if (paidLike && !input.signatureValid) {
    return { ok: false, reason: "invalid_signature" };
  }
  const verificationResult: CicEventVerificationResult = input.signatureValid
    ? "verified"
    : paidLike
      ? "invalid_signature"
      : "unverified";
  if (verificationResult === "invalid_signature") {
    return { ok: false, reason: "invalid_signature" };
  }
  const event: CicInboxEvent = {
    id: `evt_${fingerprintPayload(input.rawBody).slice(0, 16)}`,
    connectionId: input.connectionId,
    providerId: input.providerId,
    providerEventId: input.providerEventId,
    canonicalType: input.canonicalType,
    occurredAt: input.occurredAt,
    receivedAt: input.nowIso ?? new Date().toISOString(),
    schemaVersion: 1,
    payloadFingerprint: fingerprintPayload(input.rawBody),
    verificationResult,
    processingStatus: "received",
    correlationId: input.correlationId,
  };
  return { ok: true, event };
}
