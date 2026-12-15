/**
 * Approved discovery / knowledge source handoff → Agent 2.
 * Provenance, tenant, scope, deletion, SSRF — no parallel knowledge store.
 */

import { evaluateConnectFetchTarget } from "./security";
import type { ConnectTenantBinding } from "./types";
import { CONNECT_PKG2_CONTRACT_ID, CONNECT_PKG2_CONTRACT_VERSION } from "./pkg2-shopify-woo";

export const CONNECT_KNOWLEDGE_HANDOFF_VERSION = "1.0.0" as const;
export const CONNECT_KNOWLEDGE_HANDOFF_ID =
  "agent5.connect.approved_knowledge_source.v1" as const;

export type ApprovedKnowledgeSourceProposal = {
  handoffId: typeof CONNECT_KNOWLEDGE_HANDOFF_ID;
  version: typeof CONNECT_KNOWLEDGE_HANDOFF_VERSION;
  producer: "A5";
  consumer: "A2";
  binding: ConnectTenantBinding;
  source: {
    sourceId: string;
    kind: "public_https_page" | "authorized_api_document" | "provider_catalog_slice";
    url: string | null;
    /** Opaque provider resource id when applicable. */
    externalId: string | null;
    title: string;
    contentFingerprint: string;
    untrustedContent: true;
  };
  provenance: {
    discoveredAtIso: string;
    discoveryJobId: string | null;
    connectorContractId: typeof CONNECT_PKG2_CONTRACT_ID;
    connectorContractVersion: typeof CONNECT_PKG2_CONTRACT_VERSION;
  };
  scope: {
    /** Never broader than connection tenant. */
    tenantId: string;
    connectionId: string;
    allowPublicRetrieval: boolean;
    requiresHumanApproval: true;
  };
  deletion: {
    policy: "soft_tombstone" | "hard_delete_on_revoke";
    revocable: true;
  };
  ssrf: {
    evaluated: true;
    allowed: boolean;
    reason: string | null;
  };
  /** Kompis retrieval must not activate until A2 approval + owner path. */
  kompisRetrievalArmed: false;
};

export type KnowledgeHandoffResult =
  | { ok: true; proposal: ApprovedKnowledgeSourceProposal }
  | {
      ok: false;
      reason:
        | "tenant_mismatch"
        | "ssrf_blocked"
        | "missing_fingerprint"
        | "missing_source";
    };

export function buildApprovedKnowledgeSourceHandoff(input: {
  binding: ConnectTenantBinding;
  sourceId: string;
  kind: ApprovedKnowledgeSourceProposal["source"]["kind"];
  url: string | null;
  externalId: string | null;
  title: string;
  contentFingerprint: string;
  discoveredAtIso: string;
  discoveryJobId?: string | null;
  allowPublicRetrieval?: boolean;
}): KnowledgeHandoffResult {
  if (!input.binding.tenantId || !input.binding.connectionId) {
    return { ok: false, reason: "tenant_mismatch" };
  }
  if (!input.contentFingerprint.trim()) {
    return { ok: false, reason: "missing_fingerprint" };
  }
  if (!input.sourceId.trim() || !input.title.trim()) {
    return { ok: false, reason: "missing_source" };
  }

  let ssrfAllowed = true;
  let ssrfReason: string | null = null;
  if (input.url) {
    const evalResult = evaluateConnectFetchTarget({ url: input.url });
    if (!evalResult.ok) {
      ssrfAllowed = false;
      ssrfReason = evalResult.reason;
      return { ok: false, reason: "ssrf_blocked" };
    }
  }

  const proposal: ApprovedKnowledgeSourceProposal = {
    handoffId: CONNECT_KNOWLEDGE_HANDOFF_ID,
    version: CONNECT_KNOWLEDGE_HANDOFF_VERSION,
    producer: "A5",
    consumer: "A2",
    binding: input.binding,
    source: {
      sourceId: input.sourceId.trim(),
      kind: input.kind,
      url: input.url,
      externalId: input.externalId,
      title: input.title.trim(),
      contentFingerprint: input.contentFingerprint.trim(),
      untrustedContent: true,
    },
    provenance: {
      discoveredAtIso: input.discoveredAtIso,
      discoveryJobId: input.discoveryJobId ?? null,
      connectorContractId: CONNECT_PKG2_CONTRACT_ID,
      connectorContractVersion: CONNECT_PKG2_CONTRACT_VERSION,
    },
    scope: {
      tenantId: input.binding.tenantId,
      connectionId: input.binding.connectionId,
      allowPublicRetrieval: input.allowPublicRetrieval ?? false,
      requiresHumanApproval: true,
    },
    deletion: {
      policy: "soft_tombstone",
      revocable: true,
    },
    ssrf: {
      evaluated: true,
      allowed: ssrfAllowed,
      reason: ssrfReason,
    },
    kompisRetrievalArmed: false,
  };
  return { ok: true, proposal };
}
