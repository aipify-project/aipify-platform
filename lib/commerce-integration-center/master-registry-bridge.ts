/**
 * Agent 4 — Commerce / Connect consumption of sealed PKG-M0 master registry.
 * Import shared contracts from @/lib/core/master-registry only.
 * Does not mutate MASTER_ENGINE_DESCRIPTORS; proposals use preview only.
 */

import {
  MASTER_ORCHESTRATION_DESIGN,
  MASTER_REGISTRY_CONTRACT_VERSION,
  admitMasterProviderEvent,
  buildMasterJobMetadata,
  gateMasterJobExecution,
  getMasterEngineDescriptor,
  previewMasterRegistryContribution,
  type MasterJobMetadata,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "@/lib/core/master-registry";
import type {
  AdmitConnectEventInput,
  AdmitConnectEventResult,
} from "@/lib/aipify-connect/event-envelope";
import type { ConnectJobContract } from "@/lib/aipify-connect/robot-capabilities";
import type {
  ConnectTenantBinding,
  ConnectTriggerType,
} from "@/lib/aipify-connect/types";
import type { CicConnectionRecord } from "./connection-model";
import {
  admitInboxEvent,
  type CicCanonicalEventType,
  type CicInboxEvent,
} from "./event-inbox";
import type { CicProviderId } from "./types";

export const CIC_MASTER_REGISTRY_ENGINE_ID = "commerce.cic" as const;

export function getCicMasterEngineDescriptor() {
  return getMasterEngineDescriptor(CIC_MASTER_REGISTRY_ENGINE_ID);
}

/**
 * Build a tenant-bound connection record for webhook admission.
 * Tenant comes from Core material / org resolve — never from external payload.
 */
export function buildCicWebhookConnectionRecord(input: {
  connectionId: string;
  tenantId: string;
  programId?: string;
  providerId: Extract<CicProviderId, "shopify" | "woocommerce">;
  externalAccountId: string;
  domain?: string | null;
  nowIso?: string;
}): CicConnectionRecord {
  const now = input.nowIso ?? new Date().toISOString();
  return {
    id: input.connectionId,
    tenantId: input.tenantId,
    programId: input.programId ?? "tenant_commercial",
    providerId: input.providerId,
    externalAccountId: input.externalAccountId,
    externalAccountLabel: input.externalAccountId,
    domain: input.domain ?? null,
    environment: "live",
    status: "connected",
    credentialRef: null,
    scopes: [],
    verifiedAt: now,
    lastSuccessAt: null,
    nextSyncAt: null,
    errorClass: null,
    syncCursor: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Admit provider webhook via sealed master registry → Connect envelope. */
export function admitCicProviderEventViaMasterRegistry(
  input: AdmitConnectEventInput,
): AdmitConnectEventResult {
  return admitMasterProviderEvent(input);
}

export type CicWebhookAdmitResult =
  | {
      path: "master_registry";
      ok: true;
      envelope: NonNullable<
        Extract<AdmitConnectEventResult, { ok: true }>["envelope"]
      >;
      inboxEvent: CicInboxEvent;
    }
  | {
      path: "master_registry";
      ok: false;
      reason: Extract<AdmitConnectEventResult, { ok: false }>["reason"];
    }
  | {
      path: "inbox_only";
      ok: true;
      inboxEvent: CicInboxEvent;
      /** Tenant unresolved — master registry admit requires connection tenant bind. */
      deferredMasterRegistry: true;
    }
  | {
      path: "inbox_only";
      ok: false;
      reason: string;
      deferredMasterRegistry: true;
    };

/**
 * Prefer master-registry admit when tenant is known.
 * When tenant is unresolved (e.g. Shopify shop→org pending), fall back to CIC
 * inbox-only admission so webhooks stay fail-closed without inventing tenant.
 */
export function admitCicWebhookEvent(input: {
  tenantId: string | null;
  programId?: string;
  connectionId: string;
  providerId: Extract<CicProviderId, "shopify" | "woocommerce">;
  externalAccountId: string;
  domain?: string | null;
  providerEventId: string;
  canonicalType: CicCanonicalEventType;
  occurredAt: string;
  rawBody: string;
  signatureValid: boolean;
  seenKeys: ReadonlySet<string>;
  correlationId: string;
  nowIso?: string;
}): CicWebhookAdmitResult {
  const tenantId = (input.tenantId ?? "").trim();
  if (!tenantId) {
    const inbox = admitInboxEvent({
      connectionId: input.connectionId,
      providerId: input.providerId,
      providerEventId: input.providerEventId,
      canonicalType: input.canonicalType,
      occurredAt: input.occurredAt,
      rawBody: input.rawBody,
      signatureValid: input.signatureValid,
      seenKeys: input.seenKeys,
      correlationId: input.correlationId,
      nowIso: input.nowIso,
    });
    if (!inbox.ok) {
      return {
        path: "inbox_only",
        ok: false,
        reason: inbox.reason,
        deferredMasterRegistry: true,
      };
    }
    return {
      path: "inbox_only",
      ok: true,
      inboxEvent: inbox.event,
      deferredMasterRegistry: true,
    };
  }

  const connection = buildCicWebhookConnectionRecord({
    connectionId: input.connectionId,
    tenantId,
    programId: input.programId,
    providerId: input.providerId,
    externalAccountId: input.externalAccountId,
    domain: input.domain,
    nowIso: input.nowIso,
  });

  const admitted = admitMasterProviderEvent({
    connection,
    expectedTenantId: tenantId,
    expectedProgramId: connection.programId,
    providerEventId: input.providerEventId,
    canonicalType: input.canonicalType,
    occurredAt: input.occurredAt,
    rawBody: input.rawBody,
    signatureValid: input.signatureValid,
    seenKeys: input.seenKeys,
    correlationId: input.correlationId,
    source: "webhook",
    nowIso: input.nowIso,
  });

  if (!admitted.ok) {
    return {
      path: "master_registry",
      ok: false,
      reason: admitted.reason,
    };
  }

  return {
    path: "master_registry",
    ok: true,
    envelope: admitted.envelope,
    inboxEvent: admitted.envelope.inboxEvent,
  };
}

export function prepareCicSyncJobViaMasterRegistry(input: {
  jobId: string;
  binding: ConnectTenantBinding;
  trigger?: ConnectTriggerType;
  nowIso?: string;
}): MasterJobMetadata {
  return buildMasterJobMetadata({
    jobId: input.jobId,
    capability: "synchronization",
    binding: input.binding,
    trigger: input.trigger ?? "webhook",
    nowIso: input.nowIso,
  });
}

export function gateCicSyncJobViaMasterRegistry(input: {
  job: ConnectJobContract;
  entitlementGranted: boolean;
  tenantPermissionGranted: boolean;
}) {
  return gateMasterJobExecution({
    job: input.job,
    entitlementGranted: input.entitlementGranted,
    tenantPermissionGranted: input.tenantPermissionGranted,
    requestsFinancialWrite: false,
  });
}

/**
 * Contribution proposal for Agent 2 — evidence/notes refresh only.
 * Preview-validated; does not write the sealed registry.
 */
export function buildCicMasterRegistryContributionProposal(): MasterRegistryContributionProposal {
  const current = getCicMasterEngineDescriptor();
  if (!current) {
    return {
      proposedByAgent: "A4",
      rationale:
        "commerce.cic missing from sealed registry — report gap to Agent 2.",
      descriptors: [],
      contractGap: {
        exactProposedChange:
          "Ensure commerce.cic remains in MASTER_REPORT_ENGINE_IDS and MASTER_ENGINE_DESCRIPTORS.",
        blocking: true,
      },
    };
  }

  return {
    proposedByAgent: "A4",
    rationale:
      "Refresh commerce.cic evidence after authorize-status P0, customer language, and provider logo polish. Robots remain off.",
    descriptors: [
      {
        ...current,
        version: "1.0.1",
        permittedActionsSummary:
          "Shopify/Woo adapters Phase B; authorize-status server gate; other providers pending stubs. Robots inactive until YES.",
        evidenceRefs: [
          ...current.evidenceRefs,
          "docs/platform/AIPIFY_CIC_AUTH_P0_CUSTOMER_LANGUAGE_LOGO_RESULT.text",
          "lib/commerce-integration-center/master-registry-bridge.ts",
          "app/api/app/sales-partner/commerce-integrations/authorize-status/route.ts",
        ],
        notes:
          "Consume PKG-M0 via admitMasterProviderEvent / gateMasterJobExecution. No parallel queue or vault.",
      },
    ],
  };
}

export function previewCicMasterRegistryContribution(): MasterRegistryContributionResult {
  return previewMasterRegistryContribution(
    buildCicMasterRegistryContributionProposal(),
  );
}

export const CIC_MASTER_REGISTRY_CONSUMER = {
  contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
  engineId: CIC_MASTER_REGISTRY_ENGINE_ID,
  orchestration: MASTER_ORCHESTRATION_DESIGN,
  admitApi: "admitMasterProviderEvent",
  jobGateApi: "gateMasterJobExecution",
  contributionApi: "previewMasterRegistryContribution",
  robotsActivatedInM0: false,
} as const;
