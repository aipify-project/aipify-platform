/**
 * Connect Engine remaining independent completion (V5).
 * Reuses aipify-connect + CIC — no parallel vault/OAuth/queue.
 */

import {
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  evaluateAuthorizeStage,
  evaluateVaultTestStage,
  evaluateReadinessStage,
  admitPkg2Webhook,
  importReconcilePage,
  buildApprovedKnowledgeSourceHandoff,
  connectTrackingConsentAllows,
  toConnectCredentialReference,
  createInitialConnectSyncCheckpoint,
  verifyProviderWebhookSignature,
  WIX_BILLING_APPROVAL,
  CONNECT_DOWNSTREAM_REQUIREMENTS,
  type ConnectTenantBinding,
} from "@/lib/aipify-connect";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { CONNECT_PROVIDER_READINESS } from "../connect-readiness";
import {
  evaluateBookableConnectOperational,
  type BookableConnectOperationalState,
} from "../connect-operational";
import type { ProductEntitlementState } from "../types";
import type { AppRole } from "../permissions";

export type ConnectHealthSnapshot = {
  provider: string;
  status: "healthy" | "degraded" | "disconnected" | "blocked";
  lastSuccessAtIso: string | null;
  robotsActivated: false;
  durableVerified: false;
  notes: string;
};

export type ConnectRevocationResult =
  | { ok: true; connectionId: string; status: "revoked"; knowledgePolicy: "soft_tombstone" }
  | { ok: false; code: string };

/** WordPress uses existing Install Engine path — readiness only here. */
export function evaluateWordpressInstallConnectReadiness(input: {
  installationId: string | null;
  domainVerified: boolean;
  entitlementActive: boolean;
}): { ok: boolean; code: string; notes: string } {
  if (!input.entitlementActive) {
    return { ok: false, code: "entitlement_inactive", notes: "Product entitlement required." };
  }
  if (!input.installationId) {
    return { ok: false, code: "installation_missing", notes: "Use existing Install Engine begin flow." };
  }
  if (!input.domainVerified) {
    return { ok: false, code: "domain_unverified", notes: "Domain ownership must be verified first." };
  }
  return {
    ok: true,
    code: "wordpress_install_path_ready",
    notes: "Reuse Install Engine + embed runtime; no parallel WordPress OAuth.",
  };
}

export function evaluateShopifyWooConnectPipeline(input: {
  providerId: "shopify" | "woocommerce";
  oauthCompleted: boolean;
  credentialRef: string | null;
  vaultTestPassed: boolean;
  liveCredentialsAuthorized: boolean;
  rotationRequired?: boolean;
  scopesSufficient?: boolean;
}): {
  authorize: ReturnType<typeof evaluateAuthorizeStage>;
  vault: ReturnType<typeof evaluateVaultTestStage>;
  readiness: ReturnType<typeof evaluateReadinessStage>;
  robotsActivated: false;
} {
  const authorize = evaluateAuthorizeStage({
    providerId: input.providerId,
    oauthCompleted: input.oauthCompleted,
    credentialRefPresent: Boolean(input.credentialRef),
  });
  const vault = evaluateVaultTestStage({
    vaultTestPassed: input.vaultTestPassed,
    rotationRequired: Boolean(input.rotationRequired),
    liveCredentialsAuthorized: input.liveCredentialsAuthorized,
  });
  const readiness = evaluateReadinessStage({
    authorizeOk: authorize.ok,
    vaultOk: vault.ok,
    scopesSufficient: input.scopesSufficient !== false,
  });
  return {
    authorize,
    vault,
    readiness,
    robotsActivated: false,
  };
}

export function syncShopifyWooIncremental(input: {
  connection: CicConnectionRecord;
  binding: ConnectTenantBinding;
  expectedProgramId: string;
  providerEventId: string;
  rawBody: string;
  secret: string;
  signatureHeader: string;
  correlationId: string;
  nextCursor: string | null;
  hasMore: boolean;
}) {
  if (CONNECT_ROBOTS_ACTIVATED) {
    return { ok: false as const, code: "robots_unexpectedly_active" };
  }
  if (
    input.connection.providerId !== "shopify" &&
    input.connection.providerId !== "woocommerce"
  ) {
    return { ok: false as const, code: "provider_unsupported" };
  }

  const signatureValid = verifyProviderWebhookSignature({
    providerId: input.connection.providerId,
    rawBody: input.rawBody,
    secret: input.secret,
    signatureHeader: input.signatureHeader,
  });

  const admitted = admitPkg2Webhook({
    connection: input.connection,
    expectedTenantId: input.binding.tenantId,
    expectedProgramId: input.expectedProgramId,
    installationId: input.binding.installationId,
    providerEventId: input.providerEventId,
    canonicalType: "product_updated",
    occurredAt: new Date().toISOString(),
    rawBody: input.rawBody,
    signatureValid,
    seenKeys: new Set<string>(),
    correlationId: input.correlationId,
  });
  if (!admitted.ok) return { ok: false as const, code: String(admitted.reason) };

  const checkpoint = createInitialConnectSyncCheckpoint({
    binding: input.binding,
    resourceKind: "product",
  });
  const reconciled = importReconcilePage({
    checkpoint,
    binding: input.binding,
    processingOk: true,
    nextCursor: input.nextCursor,
    hasMore: input.hasMore,
  });
  if (!reconciled.ok) return { ok: false as const, code: reconciled.reason };

  return { ok: true as const, admitted, reconciled };
}

export function mapProductToApprovedKnowledge(input: {
  binding: ConnectTenantBinding;
  sourceId: string;
  externalId: string;
  title: string;
  url: string | null;
  contentFingerprint: string;
}) {
  return buildApprovedKnowledgeSourceHandoff({
    binding: input.binding,
    sourceId: input.sourceId,
    kind: "provider_catalog_slice",
    url: input.url,
    externalId: input.externalId,
    title: input.title,
    contentFingerprint: input.contentFingerprint,
    discoveredAtIso: new Date().toISOString(),
    allowPublicRetrieval: false,
  });
}

export function evaluateUniversalTrackingGate(input: {
  consentGranted: boolean | null | undefined;
}): { ok: boolean; code: string } {
  if (!connectTrackingConsentAllows(input.consentGranted)) {
    return { ok: false, code: "tracking_consent_required" };
  }
  if (CONNECT_ROBOTS_ACTIVATED) return { ok: false, code: "robots_off_required" };
  return { ok: true, code: "tracking_consent_ok_robots_off" };
}

export function revokeConnectConnection(input: {
  connection: CicConnectionRecord;
  expectedTenantId: string;
}): ConnectRevocationResult {
  if (input.connection.tenantId !== input.expectedTenantId) {
    return { ok: false, code: "tenant_mismatch" };
  }
  void toConnectCredentialReference(input.connection);
  if (CONNECT_DURABLE_PERSISTENCE_VERIFIED) {
    return { ok: false, code: "durable_unexpectedly_verified" };
  }
  return {
    ok: true,
    connectionId: input.connection.id,
    status: "revoked",
    knowledgePolicy: "soft_tombstone",
  };
}

export function connectHealthMatrix(input: {
  bookingEntitlement: ProductEntitlementState;
  rentalEntitlement: ProductEntitlementState;
  role: AppRole;
}): {
  bookable: {
    bookingDirect: BookableConnectOperationalState;
    rentalDirect: BookableConnectOperationalState;
  };
  providers: ConnectHealthSnapshot[];
  wix: typeof WIX_BILLING_APPROVAL;
  downstream: typeof CONNECT_DOWNSTREAM_REQUIREMENTS;
  readinessInventory: typeof CONNECT_PROVIDER_READINESS;
} {
  const bookingDirect = evaluateBookableConnectOperational({
    mode: "booking_direct",
    entitlement: input.bookingEntitlement,
    role: input.role,
    credentialRef: null,
  });
  const rentalDirect = evaluateBookableConnectOperational({
    mode: "booking_direct",
    entitlement: input.rentalEntitlement,
    role: input.role,
    credentialRef: null,
  });

  const providers: ConnectHealthSnapshot[] = CONNECT_PROVIDER_READINESS.map((p) => ({
    provider: p.provider,
    status:
      p.provider === "wix"
        ? p.state === "code_ready"
          ? "degraded"
          : "blocked"
        : p.state === "code_ready"
          ? "healthy"
          : p.state === "declared"
            ? "disconnected"
            : "degraded",
    lastSuccessAtIso: null,
    robotsActivated: false,
    durableVerified: false,
    notes: p.notes,
  }));

  return {
    bookable: { bookingDirect, rentalDirect },
    providers,
    wix: WIX_BILLING_APPROVAL,
    downstream: CONNECT_DOWNSTREAM_REQUIREMENTS,
    readinessInventory: CONNECT_PROVIDER_READINESS,
  };
}

/** ChatGPT / inbound assistant connection management (Agent 5). Agent 2 owns MCP authz. */
export function buildInboundAssistantConnectionHandoff() {
  return {
    connectionOwnerAgent: 5,
    authorizationOwnerAgent: 2,
    oauth: {
      reuseExisting: true,
      duplicateOauthForbidden: true,
      publicChatgptAppRegistration: false,
      productionActivation: false,
    },
    vault: {
      coreOwnsSecrets: true,
      appNeverStoresPlaintext: true,
      revokeSupported: true,
    },
    access: {
      scopedCapabilitiesOnly: true,
      noDirectDatabaseAccess: true,
      noServiceRoleKeys: true,
      noAutomaticFullChatExport: true,
    },
    separation: {
      outboundKompisToExternalTools: "kompis_outbound",
      inboundExternalAssistantToCore: "mcp_inbound_a2",
    },
  };
}
