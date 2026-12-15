/**
 * Shared source identity and synchronization checkpoint contracts.
 * Checkpoint must not advance when processing failed.
 * Multiple stores per tenant are distinct connection scopes.
 */

import type { ConnectProviderId, ConnectTenantBinding } from "./types";
import { CONNECT_CONTRACT_SCHEMA_VERSION } from "./types";

export type ConnectResourceKind =
  | "product"
  | "variant"
  | "order"
  | "payment"
  | "customer_ref"
  | "webhook_subscription"
  | "site_page"
  | "catalog_page"
  | "custom";

export type ConnectSourceIdentity = {
  schemaVersion: typeof CONNECT_CONTRACT_SCHEMA_VERSION;
  tenantId: string;
  providerId: ConnectProviderId;
  connectionId: string;
  resourceKind: ConnectResourceKind;
  /** Provider-native external id — opaque string. */
  externalId: string;
};

export function connectSourceIdentityKey(id: ConnectSourceIdentity): string {
  return [
    id.tenantId,
    id.providerId,
    id.connectionId,
    id.resourceKind,
    id.externalId,
  ].join("::");
}

export type ConnectSyncCheckpoint = {
  schemaVersion: typeof CONNECT_CONTRACT_SCHEMA_VERSION;
  tenantId: string;
  providerId: ConnectProviderId;
  connectionId: string;
  resourceKind: ConnectResourceKind;
  /** Opaque cursor for pagination / incremental sync. */
  cursor: string | null;
  /** Last successfully processed external page or watermark. */
  lastSuccessAt: string | null;
  /** Monotonic revision — only increments after successful processing. */
  revision: number;
  pagination: {
    pageSize: number | null;
    hasMore: boolean;
    nextCursor: string | null;
  };
  deletionPolicy: "soft_tombstone" | "reconcile_missing" | "provider_delete_event";
  recoveryMode: "resume_cursor" | "full_backfill" | "manual_operator";
};

export type ConnectCheckpointAdvanceInput = {
  checkpoint: ConnectSyncCheckpoint;
  binding: ConnectTenantBinding;
  /** Processing outcome for this page/batch. */
  processingOk: boolean;
  nextCursor: string | null;
  hasMore: boolean;
  nowIso?: string;
  pageSize?: number | null;
};

export type ConnectCheckpointAdvanceResult =
  | { ok: true; checkpoint: ConnectSyncCheckpoint }
  | { ok: false; reason: "tenant_mismatch" | "processing_failed_no_advance" | "connection_mismatch" };

/**
 * Advance checkpoint only after successful idempotent consumer processing.
 */
export function advanceConnectSyncCheckpoint(
  input: ConnectCheckpointAdvanceInput,
): ConnectCheckpointAdvanceResult {
  const { checkpoint, binding } = input;
  if (checkpoint.tenantId !== binding.tenantId) {
    return { ok: false, reason: "tenant_mismatch" };
  }
  if (checkpoint.connectionId !== binding.connectionId) {
    return { ok: false, reason: "connection_mismatch" };
  }
  if (checkpoint.providerId !== binding.providerId) {
    return { ok: false, reason: "connection_mismatch" };
  }
  if (!input.processingOk) {
    return { ok: false, reason: "processing_failed_no_advance" };
  }

  const now = input.nowIso ?? new Date().toISOString();
  return {
    ok: true,
    checkpoint: {
      ...checkpoint,
      cursor: input.nextCursor,
      lastSuccessAt: now,
      revision: checkpoint.revision + 1,
      pagination: {
        pageSize: input.pageSize ?? checkpoint.pagination.pageSize,
        hasMore: input.hasMore,
        nextCursor: input.nextCursor,
      },
    },
  };
}

export function createInitialConnectSyncCheckpoint(input: {
  binding: ConnectTenantBinding;
  resourceKind: ConnectResourceKind;
  deletionPolicy?: ConnectSyncCheckpoint["deletionPolicy"];
}): ConnectSyncCheckpoint {
  return {
    schemaVersion: CONNECT_CONTRACT_SCHEMA_VERSION,
    tenantId: input.binding.tenantId,
    providerId: input.binding.providerId,
    connectionId: input.binding.connectionId,
    resourceKind: input.resourceKind,
    cursor: null,
    lastSuccessAt: null,
    revision: 0,
    pagination: { pageSize: null, hasMore: true, nextCursor: null },
    deletionPolicy: input.deletionPolicy ?? "reconcile_missing",
    recoveryMode: "resume_cursor",
  };
}
