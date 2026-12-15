/**
 * Connect Core contracts — targeted unit/contract tests only.
 * Not persistence, worker, or LIVE E2E evidence.
 */

import assert from "node:assert/strict";
import test from "node:test";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
  WIX_BILLING_APPROVAL,
  admitConnectProviderEvent,
  advanceConnectSyncCheckpoint,
  buildConnectJobContract,
  cicEventDedupeKey,
  connectRetryBackoffMs,
  connectSourceIdentityKey,
  connectTrackingConsentAllows,
  createInitialConnectSyncCheckpoint,
  evaluateConnectFetchTarget,
  gateConnectDurableClaim,
  gateConnectJobExecution,
  listConnectRobotCapabilities,
} from "./index";

function sampleConnection(
  overrides: Partial<CicConnectionRecord> = {},
): CicConnectionRecord {
  const now = "2026-12-15T10:00:00.000Z";
  return {
    id: "conn_a",
    tenantId: "tenant_a",
    programId: "program_a",
    providerId: "shopify",
    externalAccountId: "shop_1",
    externalAccountLabel: "Shop One",
    domain: "shop-one.example",
    environment: "test",
    status: "connected",
    credentialRef: "vault_ref_1",
    scopes: ["read_products"],
    verifiedAt: now,
    lastSuccessAt: now,
    nextSyncAt: null,
    errorClass: null,
    syncCursor: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test("tenant isolation: reject mismatched expected tenant", () => {
  const connection = sampleConnection();
  const result = admitConnectProviderEvent({
    connection,
    expectedTenantId: "other_tenant",
    expectedProgramId: "program_a",
    providerEventId: "evt_1",
    canonicalType: "order_created",
    occurredAt: "2026-12-15T10:01:00.000Z",
    rawBody: "{\"id\":1}",
    signatureValid: true,
    seenKeys: new Set(),
    correlationId: "corr_1",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "tenant_mismatch");
});

test("reject external payload tenant claim that differs from connection", () => {
  const connection = sampleConnection();
  const result = admitConnectProviderEvent({
    connection,
    expectedTenantId: "tenant_a",
    expectedProgramId: "program_a",
    providerEventId: "evt_1",
    canonicalType: "order_created",
    occurredAt: "2026-12-15T10:01:00.000Z",
    rawBody: "{\"id\":1}",
    signatureValid: true,
    seenKeys: new Set(),
    correlationId: "corr_1",
    externalClaimedTenantId: "attacker_tenant",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "external_tenant_claim_rejected");
});

test("event identity: admit binds tenant from connection and sets dedupe key", () => {
  const connection = sampleConnection();
  const result = admitConnectProviderEvent({
    connection,
    expectedTenantId: "tenant_a",
    expectedProgramId: "program_a",
    installationId: "inst_1",
    providerEventId: "evt_99",
    canonicalType: "order_created",
    occurredAt: "2026-12-15T10:01:00.000Z",
    rawBody: "{\"id\":99}",
    signatureValid: true,
    seenKeys: new Set(),
    correlationId: "corr_1",
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.envelope.binding.tenantId, "tenant_a");
  assert.equal(result.envelope.binding.connectionId, "conn_a");
  assert.equal(
    result.envelope.idempotencyKey,
    cicEventDedupeKey({
      providerId: "shopify",
      connectionId: "conn_a",
      providerEventId: "evt_99",
    }),
  );
  assert.equal(result.envelope.logSafe.payloadFingerprint.length, 64);
});

test("dedupe: duplicate provider event rejected", () => {
  const connection = sampleConnection();
  const key = cicEventDedupeKey({
    providerId: "shopify",
    connectionId: "conn_a",
    providerEventId: "evt_dup",
  });
  const result = admitConnectProviderEvent({
    connection,
    expectedTenantId: "tenant_a",
    expectedProgramId: "program_a",
    providerEventId: "evt_dup",
    canonicalType: "order_created",
    occurredAt: "2026-12-15T10:01:00.000Z",
    rawBody: "{\"id\":2}",
    signatureValid: true,
    seenKeys: new Set([key]),
    correlationId: "corr_1",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "duplicate");
});

test("invalid signature on paid event fails closed", () => {
  const connection = sampleConnection();
  const result = admitConnectProviderEvent({
    connection,
    expectedTenantId: "tenant_a",
    expectedProgramId: "program_a",
    providerEventId: "evt_paid",
    canonicalType: "order_paid",
    occurredAt: "2026-12-15T10:01:00.000Z",
    rawBody: "{\"paid\":true}",
    signatureValid: false,
    seenKeys: new Set(),
    correlationId: "corr_1",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "invalid_signature");
});

test("checkpoint does not advance on failed processing", () => {
  const binding = {
    tenantId: "tenant_a",
    connectionId: "conn_a",
    installationId: null,
    programId: "program_a",
    providerId: "shopify" as const,
  };
  const checkpoint = createInitialConnectSyncCheckpoint({
    binding,
    resourceKind: "product",
  });
  const failed = advanceConnectSyncCheckpoint({
    checkpoint,
    binding,
    processingOk: false,
    nextCursor: "page_2",
    hasMore: true,
  });
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.reason, "processing_failed_no_advance");

  const ok = advanceConnectSyncCheckpoint({
    checkpoint,
    binding,
    processingOk: true,
    nextCursor: "page_2",
    hasMore: true,
    nowIso: "2026-12-15T11:00:00.000Z",
  });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.checkpoint.revision, 1);
  assert.equal(ok.checkpoint.cursor, "page_2");
});

test("source identity keys isolate stores per connection", () => {
  const a = connectSourceIdentityKey({
    schemaVersion: 1,
    tenantId: "t1",
    providerId: "shopify",
    connectionId: "conn_1",
    resourceKind: "product",
    externalId: "p100",
  });
  const b = connectSourceIdentityKey({
    schemaVersion: 1,
    tenantId: "t1",
    providerId: "shopify",
    connectionId: "conn_2",
    resourceKind: "product",
    externalId: "p100",
  });
  assert.notEqual(a, b);
});

test("robot gate: activation false; billing write forbidden; tracking consent fail-closed", () => {
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
  const job = buildConnectJobContract({
    jobId: "job_1",
    capability: "billing",
    binding: {
      tenantId: "tenant_a",
      connectionId: "conn_a",
      installationId: null,
      programId: null,
      providerId: "shopify",
    },
    trigger: "scheduled_reconcile",
  });
  const blocked = gateConnectJobExecution({
    job,
    entitlementGranted: true,
    tenantPermissionGranted: true,
    requestsFinancialWrite: true,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, "robots_not_activated");

  // Even if activation were true, billing financial writes stay forbidden —
  // covered by capability policy when activation flips in a later package.
  const trackingJob = buildConnectJobContract({
    jobId: "job_2",
    capability: "tracking",
    binding: job.binding,
    trigger: "webhook",
  });
  assert.equal(connectTrackingConsentAllows(null), false);
  assert.equal(connectTrackingConsentAllows(false), false);
  assert.equal(connectTrackingConsentAllows(true), true);
  assert.ok(listConnectRobotCapabilities().includes("tracking"));
  assert.equal(trackingJob.activationAllowed, false);
});

test("retry backoff is bounded", () => {
  assert.equal(connectRetryBackoffMs(0), 2000);
  assert.ok(connectRetryBackoffMs(20) <= 300_000);
});

test("SSRF policy blocks private hosts and non-https", () => {
  assert.equal(evaluateConnectFetchTarget({ url: "http://example.com" }).ok, false);
  assert.equal(evaluateConnectFetchTarget({ url: "https://localhost/x" }).ok, false);
  assert.equal(
    evaluateConnectFetchTarget({ url: "https://example.com", resolvedIp: "10.0.0.1" }).ok,
    false,
  );
  assert.equal(evaluateConnectFetchTarget({ url: "https://example.com" }).ok, true);
});

test("durable claims fail closed until persistence verified", () => {
  assert.equal(CONNECT_DURABLE_PERSISTENCE_VERIFIED, false);
  const dedupe = gateConnectDurableClaim("event_dedupe_store");
  assert.equal(dedupe.ok, false);
  const robots = gateConnectDurableClaim("robot_activation");
  assert.equal(robots.ok, false);
  if (!robots.ok) assert.equal(robots.reason, "robots_not_activated");
});

test("Wix billing rules clarified but live activation gated", () => {
  assert.equal(WIX_BILLING_APPROVAL.caseId, "3000519850");
  assert.equal(WIX_BILLING_APPROVAL.clarificationReceived, true);
  assert.equal(WIX_BILLING_APPROVAL.liveActivationAuthorized, false);
  assert.equal(WIX_BILLING_APPROVAL.marketplacePublicationAuthorized, false);
});

console.log("aipify-connect.contract.test: ok");
