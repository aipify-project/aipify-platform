/**
 * Website Page Studio V2 lifecycle — draft → preview → approval → publish → proof → rollback.
 * Live publication is always disarmed in this package (fixtures only).
 * Reuses Website CMS proof semantics (db + ack + HTTP) without claiming LIVE active.
 */

import type {
  WebsitePageDocument,
  WebsitePageLifecycleRecord,
  WebsitePageLifecycleStatus,
} from "./types";
import { sanitizeWebsitePageDocument } from "./schema";

export const WEBSITE_PAGE_LIVE_PUBLICATION_ARMED = false as const;

function baseRecord(
  document: WebsitePageDocument,
  status: WebsitePageLifecycleStatus,
): WebsitePageLifecycleRecord {
  return {
    pageId: document.pageId,
    organizationId: document.organizationId,
    status,
    revision: document.revision,
    previewId: null,
    previewVerifiedAt: null,
    approvalActorId: null,
    approvalAt: null,
    publishOperationId: null,
    proof: null,
    activeVersionId: null,
    previousVersionId: null,
    livePublicationArmed: false,
    idempotencyKey: null,
    failureCode: null,
  };
}

export type LifecycleStepResult =
  | { ok: true; record: WebsitePageLifecycleRecord; document: WebsitePageDocument }
  | { ok: false; errorCode: string; record?: WebsitePageLifecycleRecord };

export function createWebsitePageDraft(
  input: unknown,
): LifecycleStepResult {
  const sanitized = sanitizeWebsitePageDocument(input);
  if (!sanitized.ok) {
    return { ok: false, errorCode: sanitized.errorCode };
  }
  return {
    ok: true,
    document: sanitized.document,
    record: baseRecord(sanitized.document, "draft"),
  };
}

export function prepareWebsitePagePreview(
  document: WebsitePageDocument,
  record: WebsitePageLifecycleRecord,
  nowIso = new Date().toISOString(),
): LifecycleStepResult {
  if (record.organizationId !== document.organizationId) {
    return { ok: false, errorCode: "tenant_mismatch", record };
  }
  if (record.revision !== document.revision) {
    return { ok: false, errorCode: "revision_conflict", record };
  }
  if (record.status !== "draft" && record.status !== "preview_ready") {
    return { ok: false, errorCode: "invalid_status", record };
  }
  return {
    ok: true,
    document,
    record: {
      ...record,
      status: "preview_ready",
      previewId: `preview_${document.pageId}_${document.revision}`,
      previewVerifiedAt: nowIso,
      failureCode: null,
    },
  };
}

export function requestWebsitePagePublishApproval(
  document: WebsitePageDocument,
  record: WebsitePageLifecycleRecord,
  actorId: string,
): LifecycleStepResult {
  if (!actorId.trim()) {
    return { ok: false, errorCode: "actor_required", record };
  }
  if (record.status !== "preview_ready") {
    return { ok: false, errorCode: "preview_required", record };
  }
  if (!record.previewVerifiedAt) {
    return { ok: false, errorCode: "preview_not_verified", record };
  }
  return {
    ok: true,
    document,
    record: {
      ...record,
      status: "awaiting_approval",
      failureCode: null,
    },
  };
}

export function approveWebsitePagePublish(
  document: WebsitePageDocument,
  record: WebsitePageLifecycleRecord,
  actorId: string,
  confirmation: boolean,
  nowIso = new Date().toISOString(),
): LifecycleStepResult {
  if (!confirmation) {
    return { ok: false, errorCode: "confirmation_required", record };
  }
  if (!actorId.trim()) {
    return { ok: false, errorCode: "actor_required", record };
  }
  if (record.status !== "awaiting_approval") {
    return { ok: false, errorCode: "approval_not_requested", record };
  }
  return {
    ok: true,
    document,
    record: {
      ...record,
      status: "approved",
      approvalActorId: actorId,
      approvalAt: nowIso,
      failureCode: null,
    },
  };
}

/**
 * Attempts publish. Always remains disarmed for live customer sites in V2 —
 * returns publish_pending_proof with fixture proof fields, never claims LIVE active
 * unless all three proofs are true AND livePublicationArmed (which is false).
 */
export function publishWebsitePageWithProofFixture(
  document: WebsitePageDocument,
  record: WebsitePageLifecycleRecord,
  input: {
    idempotencyKey: string;
    confirmation: boolean;
    /** Fixture-only proof flags — Production HTTP/ack stay false until YES. */
    fixtureProof?: {
      dbChecksumMatch?: boolean;
      acknowledgementOk?: boolean;
      httpProofOk?: boolean;
    };
  },
): LifecycleStepResult {
  if (!input.confirmation) {
    return { ok: false, errorCode: "confirmation_required", record };
  }
  if (!input.idempotencyKey || input.idempotencyKey.length < 8) {
    return { ok: false, errorCode: "invalid_idempotency_key", record };
  }
  if (record.status !== "approved") {
    return { ok: false, errorCode: "approval_required", record };
  }
  if (record.idempotencyKey === input.idempotencyKey && record.publishOperationId) {
    return { ok: true, document, record };
  }

  const proof = {
    dbChecksumMatch: input.fixtureProof?.dbChecksumMatch === true,
    acknowledgementOk: input.fixtureProof?.acknowledgementOk === true,
    httpProofOk: input.fixtureProof?.httpProofOk === true,
  };

  const fullyVerified =
    proof.dbChecksumMatch && proof.acknowledgementOk && proof.httpProofOk;

  // Live arming is permanently false in this package.
  const status: WebsitePageLifecycleStatus =
    fullyVerified && WEBSITE_PAGE_LIVE_PUBLICATION_ARMED
      ? "active"
      : fullyVerified
        ? "publish_pending_proof"
        : "publish_pending_proof";

  const versionId = `ver_${document.pageId}_r${document.revision + 1}`;

  return {
    ok: true,
    document: {
      ...document,
      revision: document.revision + 1,
      updatedAtIso: new Date().toISOString(),
    },
    record: {
      ...record,
      status: WEBSITE_PAGE_LIVE_PUBLICATION_ARMED && fullyVerified ? "active" : status,
      revision: document.revision + 1,
      publishOperationId: `op_${input.idempotencyKey.slice(0, 24)}`,
      idempotencyKey: input.idempotencyKey,
      proof,
      previousVersionId: record.activeVersionId,
      activeVersionId:
        WEBSITE_PAGE_LIVE_PUBLICATION_ARMED && fullyVerified ? versionId : null,
      failureCode: null,
    },
  };
}

export function rollbackWebsitePageFixture(
  document: WebsitePageDocument,
  record: WebsitePageLifecycleRecord,
  input: {
    idempotencyKey: string;
    confirmation: boolean;
    targetVersionId: string;
  },
): LifecycleStepResult {
  if (!input.confirmation) {
    return { ok: false, errorCode: "confirmation_required", record };
  }
  if (!input.idempotencyKey || input.idempotencyKey.length < 8) {
    return { ok: false, errorCode: "invalid_idempotency_key", record };
  }
  if (!input.targetVersionId.trim()) {
    return { ok: false, errorCode: "target_version_required", record };
  }
  if (
    record.status !== "publish_pending_proof" &&
    record.status !== "active" &&
    record.status !== "rolled_back"
  ) {
    return { ok: false, errorCode: "nothing_to_rollback", record };
  }

  return {
    ok: true,
    document: {
      ...document,
      revision: document.revision + 1,
      updatedAtIso: new Date().toISOString(),
    },
    record: {
      ...record,
      status: "rolled_back",
      revision: document.revision + 1,
      previousVersionId: record.activeVersionId,
      activeVersionId: WEBSITE_PAGE_LIVE_PUBLICATION_ARMED
        ? input.targetVersionId
        : null,
      idempotencyKey: input.idempotencyKey,
      publishOperationId: `rollback_${input.idempotencyKey.slice(0, 20)}`,
      proof: {
        dbChecksumMatch: true,
        acknowledgementOk: false,
        httpProofOk: false,
      },
      failureCode: null,
    },
  };
}
