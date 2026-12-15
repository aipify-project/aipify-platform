/**
 * Agent 4 PKG-M0 consumption — commerce.cic bridge contract tests.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect/types";
import {
  CIC_MASTER_REGISTRY_CONSUMER,
  CIC_MASTER_REGISTRY_ENGINE_ID,
  admitCicWebhookEvent,
  buildCicWebhookConnectionRecord,
  gateCicSyncJobViaMasterRegistry,
  getCicMasterEngineDescriptor,
  prepareCicSyncJobViaMasterRegistry,
  previewCicMasterRegistryContribution,
} from "./master-registry-bridge";

test("commerce.cic descriptor available from sealed registry", () => {
  const d = getCicMasterEngineDescriptor();
  assert.ok(d);
  assert.equal(d.id, CIC_MASTER_REGISTRY_ENGINE_ID);
  assert.equal(CIC_MASTER_REGISTRY_CONSUMER.contractVersion, "1.1.0");
  assert.equal(CIC_MASTER_REGISTRY_CONSUMER.robotsActivatedInM0, false);
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
});

test("contribution preview succeeds without mutating sealed registry", () => {
  const preview = previewCicMasterRegistryContribution();
  assert.equal(preview.ok, true);
  if (preview.ok) {
    assert.ok(preview.previewIds.includes("commerce.cic"));
  }
  const still = getCicMasterEngineDescriptor();
  // V2 sealed commerce.cic at 1.0.1 — preview must not mutate further.
  assert.equal(still?.version, "1.0.1");
});

test("webhook admit uses master registry when tenant known", () => {
  const seen = new Set<string>();
  const admitted = admitCicWebhookEvent({
    tenantId: "org_tenant_a",
    connectionId: "conn_woo_1",
    providerId: "woocommerce",
    externalAccountId: "store.example",
    providerEventId: "order_99",
    canonicalType: "order_paid",
    occurredAt: "2026-12-15T10:00:00.000Z",
    rawBody: '{"id":99,"status":"completed"}',
    signatureValid: true,
    seenKeys: seen,
    correlationId: "corr_99",
  });
  assert.equal(admitted.path, "master_registry");
  assert.equal(admitted.ok, true);
  if (admitted.ok && admitted.path === "master_registry") {
    assert.equal(admitted.envelope.binding.tenantId, "org_tenant_a");
    assert.equal(admitted.envelope.binding.providerId, "woocommerce");
  }
});

test("webhook admit defers master registry when tenant unresolved", () => {
  const seen = new Set<string>();
  const admitted = admitCicWebhookEvent({
    tenantId: null,
    connectionId: "shopify:example.myshopify.com",
    providerId: "shopify",
    externalAccountId: "example.myshopify.com",
    domain: "example.myshopify.com",
    providerEventId: "order_1",
    canonicalType: "order_paid",
    occurredAt: "2026-12-15T10:00:00.000Z",
    rawBody: '{"id":1}',
    signatureValid: true,
    seenKeys: seen,
    correlationId: "corr_1",
  });
  assert.equal(admitted.path, "inbox_only");
  assert.equal(admitted.ok, true);
  if (admitted.ok && admitted.path === "inbox_only") {
    assert.equal(admitted.deferredMasterRegistry, true);
  }
});

test("sync job gate remains fail-closed while robots off", () => {
  const connection = buildCicWebhookConnectionRecord({
    connectionId: "conn_1",
    tenantId: "org_a",
    providerId: "shopify",
    externalAccountId: "shop_a",
  });
  const meta = prepareCicSyncJobViaMasterRegistry({
    jobId: "job_sync_1",
    binding: {
      tenantId: connection.tenantId,
      connectionId: connection.id,
      installationId: null,
      programId: connection.programId,
      providerId: "shopify",
    },
  });
  assert.equal(meta.robotsActivated, false);
  const gated = gateCicSyncJobViaMasterRegistry({
    job: meta.connectJob,
    entitlementGranted: true,
    tenantPermissionGranted: true,
  });
  assert.equal(gated.ok, false);
  if (!gated.ok) assert.equal(gated.reason, "robots_not_activated");
});

console.log("master-registry-bridge.test: ok");
