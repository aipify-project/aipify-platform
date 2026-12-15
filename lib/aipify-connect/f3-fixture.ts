/**
 * F3 contract fixture — Connect authorize → vault/test → signed event →
 * tenant resolution → dedupe/checkpoint → approved knowledge source → Kompis retrieval disarmed.
 * ENVIRONMENT: fixture / authorized non-production contracts only.
 */

import { createHmac } from "node:crypto";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { createInitialConnectSyncCheckpoint } from "./sync-checkpoint";
import { buildApprovedKnowledgeSourceHandoff } from "./knowledge-source-handoff";
import {
  admitPkg2Webhook,
  connectPkg2Meta,
  evaluateAuthorizeStage,
  evaluateReadinessStage,
  evaluateVaultTestStage,
  importReconcilePage,
  resolveTenantFromConnection,
  verifyProviderWebhookSignature,
} from "./pkg2-shopify-woo";
import { CONNECT_ROBOTS_ACTIVATED } from "./types";

/** Local fixture connection — avoid importing master-registry-bridge (circular with connect barrel). */
function buildFixtureShopifyConnection(nowIso: string): CicConnectionRecord {
  return {
    id: "conn_shop_1",
    tenantId: "tenant_fixture_connect_a",
    programId: "tenant_commercial",
    providerId: "shopify",
    externalAccountId: "shop-fixture.myshopify.com",
    externalAccountLabel: "shop-fixture.myshopify.com",
    domain: null,
    environment: "live",
    status: "connected",
    credentialRef: "vault_ref_fixture",
    scopes: [],
    verifiedAt: nowIso,
    lastSuccessAt: null,
    nextSyncAt: null,
    errorClass: null,
    syncCursor: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export const F3_FIXTURE_ID = "agent5.f3.connect_boundary.v1" as const;

export type F3FixtureReport = {
  fixtureId: typeof F3_FIXTURE_ID;
  environment: "fixture_contract";
  runtimeEvidence: false;
  productionClaim: false;
  robotsActivated: false;
  steps: Record<string, boolean>;
  notes: string[];
};

export function runF3ConnectBoundaryFixture(): F3FixtureReport {
  const notes: string[] = [];
  const steps: Record<string, boolean> = {};
  const meta = connectPkg2Meta();
  steps.robots_off = meta.robotsActivated === false && CONNECT_ROBOTS_ACTIVATED === false;
  steps.durable_unverified = meta.durablePersistenceVerified === false;

  const connection = buildFixtureShopifyConnection("2026-03-16T12:00:00.000Z");

  const tenant = resolveTenantFromConnection({
    connection,
    expectedTenantId: "tenant_fixture_connect_a",
    expectedProgramId: "tenant_commercial",
  });
  steps.tenant_from_connection = tenant.ok === true;

  const forgedTenant = resolveTenantFromConnection({
    connection,
    expectedTenantId: "other_tenant",
    expectedProgramId: "tenant_commercial",
  });
  steps.unknown_tenant_rejected =
    forgedTenant.ok === false && forgedTenant.reason === "tenant_mismatch";

  const auth = evaluateAuthorizeStage({
    providerId: "shopify",
    oauthCompleted: true,
    credentialRefPresent: true,
  });
  steps.authorize = auth.ok;

  const vault = evaluateVaultTestStage({
    vaultTestPassed: true,
    rotationRequired: false,
    liveCredentialsAuthorized: false,
  });
  steps.vault_blocks_without_live_yes =
    vault.ok === false && vault.reason === "live_credentials_not_authorized";

  const vaultSandbox = evaluateVaultTestStage({
    vaultTestPassed: true,
    rotationRequired: false,
    liveCredentialsAuthorized: true,
  });
  const ready = evaluateReadinessStage({
    authorizeOk: auth.ok,
    vaultOk: vaultSandbox.ok,
    scopesSufficient: true,
  });
  steps.readiness_robots_off = ready.ok === true;

  const rawBody = JSON.stringify({ id: 9001, shop_domain: "evil-claim.example" });
  const secret = "shpss_fixture_secret";
  const hmac = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  steps.signature_valid = verifyProviderWebhookSignature({
    providerId: "shopify",
    rawBody,
    secret,
    signatureHeader: hmac,
  });
  steps.signature_forged_rejected = !verifyProviderWebhookSignature({
    providerId: "shopify",
    rawBody,
    secret,
    signatureHeader: "forged",
  });

  const seen = new Set<string>();
  if (!tenant.ok) {
    notes.push("tenant_resolve_failed");
  } else {
    const admit1 = admitPkg2Webhook({
      connection,
      expectedTenantId: tenant.binding.tenantId,
      expectedProgramId: "tenant_commercial",
      providerEventId: "evt_9001",
      canonicalType: "order_paid",
      occurredAt: "2026-03-16T12:01:00.000Z",
      rawBody,
      signatureValid: true,
      seenKeys: seen,
      correlationId: "f3-1",
      externalClaimedTenantId: "attacker_tenant",
    });
    steps.external_tenant_claim_rejected =
      admit1.ok === false && admit1.reason === "external_tenant_claim_rejected";

    const admitOk = admitPkg2Webhook({
      connection,
      expectedTenantId: tenant.binding.tenantId,
      expectedProgramId: "tenant_commercial",
      providerEventId: "evt_9001",
      canonicalType: "order_paid",
      occurredAt: "2026-03-16T12:01:00.000Z",
      rawBody,
      signatureValid: true,
      seenKeys: seen,
      correlationId: "f3-2",
    });
    steps.webhook_admit = admitOk.ok === true;
    if (admitOk.ok) {
      seen.add(
        `${connection.providerId}::${connection.id}::evt_9001`,
      );
    }

    const admitDup = admitPkg2Webhook({
      connection,
      expectedTenantId: tenant.binding.tenantId,
      expectedProgramId: "tenant_commercial",
      providerEventId: "evt_9001",
      canonicalType: "order_paid",
      occurredAt: "2026-03-16T12:02:00.000Z",
      rawBody,
      signatureValid: true,
      seenKeys: seen,
      correlationId: "f3-3",
    });
    steps.dedupe_duplicate =
      admitDup.ok === false &&
      (admitDup.reason === "duplicate" || admitDup.reason === "replay");

    const checkpoint = createInitialConnectSyncCheckpoint({
      binding: tenant.binding,
      resourceKind: "product",
    });
    const pageFail = importReconcilePage({
      checkpoint,
      binding: tenant.binding,
      processingOk: false,
      nextCursor: "page2",
      hasMore: true,
    });
    steps.checkpoint_no_advance_on_fail =
      pageFail.ok === false && pageFail.reason === "processing_failed_no_advance";

    const pageOk = importReconcilePage({
      checkpoint,
      binding: tenant.binding,
      processingOk: true,
      nextCursor: "page2",
      hasMore: true,
      fetchUrl: "https://example.com/catalog.json",
    });
    steps.checkpoint_advance = pageOk.ok === true;

    const ssrf = importReconcilePage({
      checkpoint,
      binding: tenant.binding,
      processingOk: true,
      nextCursor: null,
      hasMore: false,
      fetchUrl: "http://127.0.0.1/admin",
    });
    steps.ssrf_blocked = ssrf.ok === false;

    const knowledge = buildApprovedKnowledgeSourceHandoff({
      binding: tenant.binding,
      sourceId: "src_1",
      kind: "public_https_page",
      url: "https://example.com/about",
      externalId: null,
      title: "About",
      contentFingerprint: "abc123fingerprint",
      discoveredAtIso: "2026-03-16T12:05:00.000Z",
    });
    steps.knowledge_handoff =
      knowledge.ok === true && knowledge.proposal.kompisRetrievalArmed === false;

    const knowledgeSsrf = buildApprovedKnowledgeSourceHandoff({
      binding: tenant.binding,
      sourceId: "src_bad",
      kind: "public_https_page",
      url: "https://169.254.169.254/latest/meta-data",
      externalId: null,
      title: "bad",
      contentFingerprint: "badfp",
      discoveredAtIso: "2026-03-16T12:06:00.000Z",
    });
    steps.knowledge_ssrf_blocked =
      knowledgeSsrf.ok === false && knowledgeSsrf.reason === "ssrf_blocked";
  }

  const allOk = Object.values(steps).every(Boolean);
  if (!allOk) {
    notes.push(
      ...Object.entries(steps)
        .filter(([, v]) => !v)
        .map(([k]) => `fail:${k}`),
    );
  }

  return {
    fixtureId: F3_FIXTURE_ID,
    environment: "fixture_contract",
    runtimeEvidence: false,
    productionClaim: false,
    robotsActivated: false,
    steps,
    notes,
  };
}
