/**
 * Shared Connect provider event envelope.
 * Extends CIC event-inbox — does not compete with CicInboxEvent.
 * Tenant ID is never taken from the external payload.
 */

import {
  admitInboxEvent,
  cicEventDedupeKey,
  fingerprintPayload,
  type CicCanonicalEventType,
  type CicEventVerificationResult,
  type CicInboxEvent,
} from "@/lib/commerce-integration-center/event-inbox";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { assertConnectionTenantBound } from "@/lib/commerce-integration-center/connection-model";
import {
  CONNECT_CONTRACT_SCHEMA_VERSION,
  type ConnectTenantBinding,
} from "./types";

export const CONNECT_EVENT_ENVELOPE_VERSION = CONNECT_CONTRACT_SCHEMA_VERSION;

export type ConnectProviderEventEnvelope = {
  schemaVersion: typeof CONNECT_EVENT_ENVELOPE_VERSION;
  /** Stable Connect envelope id (content-addressed from inbox admission). */
  envelopeId: string;
  binding: ConnectTenantBinding;
  providerEventId: string;
  canonicalType: CicCanonicalEventType;
  source: "webhook" | "poll" | "backfill" | "operator";
  occurredAt: string;
  receivedAt: string;
  /** Idempotency identity — scoped to provider + connection + providerEventId. */
  idempotencyKey: string;
  payloadFingerprint: string;
  verificationResult: CicEventVerificationResult;
  /** Minimal retention: fingerprint + ids only in logs; raw body not stored here. */
  logSafe: {
    providerId: string;
    connectionId: string;
    providerEventId: string;
    canonicalType: CicCanonicalEventType;
    verificationResult: CicEventVerificationResult;
    payloadFingerprint: string;
  };
  /** Underlying CIC inbox event — single inbox model. */
  inboxEvent: CicInboxEvent;
};

export type AdmitConnectEventInput = {
  connection: CicConnectionRecord;
  /** Expected tenant — must match connection.tenantId. */
  expectedTenantId: string;
  expectedProgramId: string;
  installationId?: string | null;
  providerEventId: string;
  canonicalType: CicCanonicalEventType;
  occurredAt: string;
  rawBody: string;
  signatureValid: boolean;
  seenKeys: ReadonlySet<string>;
  correlationId: string;
  source?: ConnectProviderEventEnvelope["source"];
  nowIso?: string;
  /** Reject if external payload claims a different tenant (defense in depth). */
  externalClaimedTenantId?: string | null;
};

export type AdmitConnectEventResult =
  | { ok: true; envelope: ConnectProviderEventEnvelope }
  | {
      ok: false;
      reason:
        | CicEventVerificationResult
        | "tenant_mismatch"
        | "external_tenant_claim_rejected"
        | "connection_unbound";
    };

/**
 * Admit an external provider event into the shared Connect envelope.
 * Derives tenant solely from the authorized connection record.
 */
export function admitConnectProviderEvent(
  input: AdmitConnectEventInput,
): AdmitConnectEventResult {
  if (
    !assertConnectionTenantBound(
      input.connection,
      input.expectedTenantId,
      input.expectedProgramId,
    )
  ) {
    return { ok: false, reason: "tenant_mismatch" };
  }

  if (
    input.externalClaimedTenantId != null &&
    String(input.externalClaimedTenantId).trim() !== "" &&
    String(input.externalClaimedTenantId).trim() !== input.connection.tenantId
  ) {
    return { ok: false, reason: "external_tenant_claim_rejected" };
  }

  if (!input.connection.id.trim() || !input.connection.providerId) {
    return { ok: false, reason: "connection_unbound" };
  }

  const admitted = admitInboxEvent({
    connectionId: input.connection.id,
    providerId: input.connection.providerId,
    providerEventId: input.providerEventId,
    canonicalType: input.canonicalType,
    occurredAt: input.occurredAt,
    rawBody: input.rawBody,
    signatureValid: input.signatureValid,
    seenKeys: input.seenKeys,
    correlationId: input.correlationId,
    nowIso: input.nowIso,
  });

  if (!admitted.ok) {
    return { ok: false, reason: admitted.reason };
  }

  const binding: ConnectTenantBinding = {
    tenantId: input.connection.tenantId,
    connectionId: input.connection.id,
    installationId: input.installationId ?? null,
    programId: input.connection.programId,
    providerId: input.connection.providerId,
  };

  const idempotencyKey = cicEventDedupeKey({
    providerId: input.connection.providerId,
    connectionId: input.connection.id,
    providerEventId: input.providerEventId,
  });

  const envelope: ConnectProviderEventEnvelope = {
    schemaVersion: CONNECT_EVENT_ENVELOPE_VERSION,
    envelopeId: admitted.event.id,
    binding,
    providerEventId: input.providerEventId,
    canonicalType: input.canonicalType,
    source: input.source ?? "webhook",
    occurredAt: admitted.event.occurredAt,
    receivedAt: admitted.event.receivedAt,
    idempotencyKey,
    payloadFingerprint: admitted.event.payloadFingerprint,
    verificationResult: admitted.event.verificationResult,
    logSafe: {
      providerId: input.connection.providerId,
      connectionId: input.connection.id,
      providerEventId: input.providerEventId,
      canonicalType: input.canonicalType,
      verificationResult: admitted.event.verificationResult,
      payloadFingerprint: admitted.event.payloadFingerprint,
    },
    inboxEvent: admitted.event,
  };

  return { ok: true, envelope };
}

export function connectEventCollisionScope(binding: ConnectTenantBinding): string {
  // Provider event IDs collide only within the same connection (store).
  return `${binding.providerId}::${binding.connectionId}`;
}

export { fingerprintPayload, cicEventDedupeKey };
