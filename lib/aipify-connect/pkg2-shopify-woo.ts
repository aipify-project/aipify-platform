/**
 * Connect PKG-2 continuation — Shopify / WooCommerce operational pipeline.
 * Reuses CIC adapters, inbox, HMAC, vault gates — no parallel vault/adapter.
 * Feature owner: APP + Connect (Agent 5). Robots remain off.
 */

import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
  type ConnectTenantBinding,
} from "./types";
import {
  admitConnectProviderEvent,
  type AdmitConnectEventInput,
  type AdmitConnectEventResult,
} from "./event-envelope";
import { advanceConnectSyncCheckpoint, type ConnectSyncCheckpoint } from "./sync-checkpoint";
import { evaluateConnectFetchTarget } from "./security";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { assertConnectionTenantBound } from "@/lib/commerce-integration-center/connection-model";
import {
  shopifyAdapterContract,
} from "@/lib/commerce-integration-center/adapters/shopify";
import {
  woocommerceAdapterContract,
} from "@/lib/commerce-integration-center/adapters/woocommerce";
import { verifyShopifyWebhookHmacBase64 } from "@/lib/commerce-integration-center/shopify-hmac";
import { verifyWooCommerceWebhookSignature } from "@/lib/commerce-integration-center/woocommerce-webhook";
import type { CicProviderId } from "@/lib/commerce-integration-center/types";

export const CONNECT_PKG2_CONTRACT_VERSION = "2.0.0" as const;
export const CONNECT_PKG2_CONTRACT_ID = "agent5.connect.pkg2.shopify_woo.v1" as const;

export type ConnectPkg2Stage =
  | "authorize"
  | "vault_test"
  | "readiness"
  | "import_reconcile"
  | "webhook_admit"
  | "knowledge_handoff";

export type ConnectPkg2StageResult =
  | { ok: true; stage: ConnectPkg2Stage; detail: string }
  | { ok: false; stage: ConnectPkg2Stage; reason: string };

export function connectPkg2Meta() {
  return {
    contractId: CONNECT_PKG2_CONTRACT_ID,
    version: CONNECT_PKG2_CONTRACT_VERSION,
    robotsActivated: CONNECT_ROBOTS_ACTIVATED,
    durablePersistenceVerified: CONNECT_DURABLE_PERSISTENCE_VERIFIED,
    shopifyAdapter: shopifyAdapterContract,
    woocommerceAdapter: woocommerceAdapterContract,
  };
}

/**
 * Tenant mapping — only from canonical connection record, never inferred from shop payload.
 */
export function resolveTenantFromConnection(input: {
  connection: CicConnectionRecord;
  expectedTenantId: string;
  expectedProgramId: string;
  installationId?: string | null;
}):
  | { ok: true; binding: ConnectTenantBinding }
  | { ok: false; reason: "tenant_mismatch" | "provider_unsupported" } {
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
    input.connection.providerId !== "shopify" &&
    input.connection.providerId !== "woocommerce"
  ) {
    return { ok: false, reason: "provider_unsupported" };
  }
  return {
    ok: true,
    binding: {
      tenantId: input.connection.tenantId,
      connectionId: input.connection.id,
      installationId: input.installationId ?? null,
      programId: input.connection.programId,
      providerId: input.connection.providerId,
    },
  };
}

export function evaluateAuthorizeStage(input: {
  providerId: Extract<CicProviderId, "shopify" | "woocommerce">;
  oauthCompleted: boolean;
  credentialRefPresent: boolean;
}): ConnectPkg2StageResult {
  if (!input.oauthCompleted) {
    return { ok: false, stage: "authorize", reason: "oauth_incomplete" };
  }
  if (!input.credentialRefPresent) {
    return { ok: false, stage: "authorize", reason: "credential_ref_missing" };
  }
  return {
    ok: true,
    stage: "authorize",
    detail: `${input.providerId}_authorize_contract_ready`,
  };
}

export function evaluateVaultTestStage(input: {
  vaultTestPassed: boolean;
  rotationRequired: boolean;
  liveCredentialsAuthorized: boolean;
}): ConnectPkg2StageResult {
  if (input.rotationRequired) {
    return { ok: false, stage: "vault_test", reason: "rotation_required" };
  }
  if (!input.liveCredentialsAuthorized) {
    return {
      ok: false,
      stage: "vault_test",
      reason: "live_credentials_not_authorized",
    };
  }
  if (!input.vaultTestPassed) {
    return { ok: false, stage: "vault_test", reason: "vault_test_failed" };
  }
  return { ok: true, stage: "vault_test", detail: "vault_test_passed_contract" };
}

export function evaluateReadinessStage(input: {
  authorizeOk: boolean;
  vaultOk: boolean;
  scopesSufficient: boolean;
}): ConnectPkg2StageResult {
  if (!input.authorizeOk || !input.vaultOk) {
    return { ok: false, stage: "readiness", reason: "prerequisites_incomplete" };
  }
  if (!input.scopesSufficient) {
    return { ok: false, stage: "readiness", reason: "scopes_insufficient" };
  }
  if (CONNECT_ROBOTS_ACTIVATED) {
    // Defense — robots must stay false in V2 package.
    return { ok: false, stage: "readiness", reason: "robots_unexpectedly_active" };
  }
  return { ok: true, stage: "readiness", detail: "readiness_contract_ok_robots_off" };
}

export function verifyProviderWebhookSignature(input: {
  providerId: Extract<CicProviderId, "shopify" | "woocommerce">;
  rawBody: string;
  secret: string;
  signatureHeader: string;
}): boolean {
  if (input.providerId === "shopify") {
    return verifyShopifyWebhookHmacBase64({
      rawBody: input.rawBody,
      clientSecret: input.secret,
      hmacHeader: input.signatureHeader,
    });
  }
  return verifyWooCommerceWebhookSignature({
    rawBody: input.rawBody,
    secret: input.secret,
    signatureHeader: input.signatureHeader,
  });
}

export function admitPkg2Webhook(
  input: AdmitConnectEventInput,
): AdmitConnectEventResult {
  // Preserve inbox-only unresolved shop→tenant behavior via admitConnectProviderEvent.
  return admitConnectProviderEvent(input);
}

export function importReconcilePage(input: {
  checkpoint: ConnectSyncCheckpoint;
  binding: ConnectTenantBinding;
  processingOk: boolean;
  nextCursor: string | null;
  hasMore: boolean;
  fetchUrl?: string;
}):
  | { ok: true; checkpoint: ConnectSyncCheckpoint }
  | { ok: false; reason: string } {
  if (input.fetchUrl) {
    const ssrf = evaluateConnectFetchTarget({ url: input.fetchUrl });
    if (!ssrf.ok) return { ok: false, reason: `ssrf_${ssrf.reason}` };
  }
  const advanced = advanceConnectSyncCheckpoint({
    checkpoint: input.checkpoint,
    binding: input.binding,
    processingOk: input.processingOk,
    nextCursor: input.nextCursor,
    hasMore: input.hasMore,
  });
  if (!advanced.ok) return { ok: false, reason: advanced.reason };
  return { ok: true, checkpoint: advanced.checkpoint };
}
