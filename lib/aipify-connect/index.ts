/**
 * Aipify Connect Core foundation (PKG-1).
 * Reuses CIC / app-portal integrations / companion queue patterns.
 * No parallel registry, vault, billing engine, knowledge store, or event inbox.
 */

export {
  CONNECT_CONTRACT_SCHEMA_VERSION,
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_JOB_STATUSES,
  CONNECT_ROBOT_CAPABILITIES,
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_TRIGGER_TYPES,
  type ConnectJobStatus,
  type ConnectProviderId,
  type ConnectRobotCapability,
  type ConnectTenantBinding,
  type ConnectTriggerType,
} from "./types";

export {
  CONNECT_EVENT_ENVELOPE_VERSION,
  admitConnectProviderEvent,
  cicEventDedupeKey,
  connectEventCollisionScope,
  fingerprintPayload,
  type AdmitConnectEventInput,
  type AdmitConnectEventResult,
  type ConnectProviderEventEnvelope,
} from "./event-envelope";

export {
  advanceConnectSyncCheckpoint,
  connectSourceIdentityKey,
  createInitialConnectSyncCheckpoint,
  type ConnectCheckpointAdvanceInput,
  type ConnectCheckpointAdvanceResult,
  type ConnectResourceKind,
  type ConnectSourceIdentity,
  type ConnectSyncCheckpoint,
} from "./sync-checkpoint";

export {
  CONNECT_CAPABILITY_POLICIES,
  CONNECT_JOB_BASE_BACKOFF_MS,
  CONNECT_JOB_LEASE_SECONDS,
  CONNECT_JOB_MAX_ATTEMPTS,
  CONNECT_JOB_MAX_BACKOFF_MS,
  buildConnectJobContract,
  connectRetryBackoffMs,
  gateConnectJobExecution,
  listConnectRobotCapabilities,
  type ConnectCapabilityPolicy,
  type ConnectJobContract,
  type ConnectJobGateResult,
} from "./robot-capabilities";

export {
  CONNECT_IMPORTED_CONTENT_BOUNDARY,
  CONNECT_RETENTION_POLICY,
  CONNECT_ROBOTS_POLICY,
  assertConnectTenantIsolation,
  connectTrackingConsentAllows,
  evaluateConnectFetchTarget,
  toConnectCredentialReference,
  type ConnectCredentialReference,
  type ConnectSsrfPolicyResult,
} from "./security";

export {
  CONNECT_SQL_CANDIDATE_PATH,
  CONNECT_SQL_CANDIDATE_STATUS,
  gateConnectDurableClaim,
  type ConnectDurableClaim,
  type ConnectDurableGateResult,
} from "./persistence";

export {
  CONNECT_DOWNSTREAM_REQUIREMENTS,
  WIX_BILLING_APPROVAL,
  type ConnectDownstreamReadiness,
  type ConnectDownstreamRequirement,
} from "./downstream";

export {
  CONNECT_PKG2_CONTRACT_ID,
  CONNECT_PKG2_CONTRACT_VERSION,
  admitPkg2Webhook,
  connectPkg2Meta,
  evaluateAuthorizeStage,
  evaluateReadinessStage,
  evaluateVaultTestStage,
  importReconcilePage,
  resolveTenantFromConnection,
  verifyProviderWebhookSignature,
  type ConnectPkg2Stage,
  type ConnectPkg2StageResult,
} from "./pkg2-shopify-woo";

export {
  CONNECT_KNOWLEDGE_HANDOFF_ID,
  CONNECT_KNOWLEDGE_HANDOFF_VERSION,
  buildApprovedKnowledgeSourceHandoff,
  type ApprovedKnowledgeSourceProposal,
  type KnowledgeHandoffResult,
} from "./knowledge-source-handoff";

export {
  F3_FIXTURE_ID,
  runF3ConnectBoundaryFixture,
  type F3FixtureReport,
} from "./f3-fixture";
