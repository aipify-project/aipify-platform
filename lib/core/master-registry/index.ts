/**
 * Sealed Master Registry + orchestration contracts (Agent 2).
 * PKG-M0 closed on main (#969). V2 seals contribution merges + disarmed runtime.
 * Other agents import from here only.
 * Approved ownership: Agent 1 Business/Commercial · Agent 2 Registry/Orchestration ·
 * Agent 3 Platform/Communication · Agent 4 Website/Page Studio · Agent 5 Booking/Connect.
 */

export {
  MASTER_REGISTRY_CONTRACT_VERSION,
  MASTER_REGISTRY_COMPATIBLE_CONTRACT_VERSIONS,
  isCompatibleMasterRegistryContractVersion,
  MASTER_ENGINE_KINDS,
  MASTER_CATALOG_READINESS,
  MASTER_RUNTIME_EVIDENCE,
  MASTER_HEALTH_CLASSES,
  MASTER_COST_CLASSES,
  type MasterEngineKind,
  type MasterCatalogReadiness,
  type MasterRuntimeEvidence,
  type MasterHealthClass,
  type MasterCostClass,
  type MasterRegistryOwnerLayer,
  type MasterEngineId,
  type MasterCapabilityRef,
  type MasterEngineDescriptor,
  type MasterEngineInventoryRow,
  type MasterRegistryValidationIssue,
} from "./types";

export {
  MASTER_ENGINE_DESCRIPTORS,
  MASTER_REPORT_ENGINE_IDS,
  getMasterEngineDescriptor,
} from "./descriptors";

export { validateMasterRegistry } from "./validate";

export {
  buildMasterEngineInventory,
  buildMasterInventoryReadModelFixture,
  resolveInventoryHealth,
  toMasterEngineInventoryRow,
  type MasterRuntimeOverlay,
} from "./inventory";

export {
  MASTER_ORCHESTRATION_DESIGN,
  admitMasterProviderEvent,
  buildMasterJobMetadata,
  gateMasterActionRequest,
  gateMasterJobExecution,
  type MasterActionRequest,
  type MasterActionResult,
  type MasterJobMetadata,
} from "./orchestration";

export {
  previewMasterRegistryContribution,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "./contribution";

export {
  APPROVED_FOUNDATION_AGENTS,
  FOUNDATION_AGENT_ASSIGNMENTS,
  getFoundationAgentAssignment,
  type ApprovedFoundationAgent,
  type FoundationAgentAssignment,
} from "./agent-ownership";

export {
  DURABLE_ORCHESTRATION_BOUNDS,
  decideDeadLetterOrRetry,
  gateOrchestrationBudget,
  getDurableOrchestrationRouting,
  type CostBudgetGate,
  type DeadLetterDecision,
  type DurableOrchestrationRouting,
} from "./durable-orchestration";

export {
  ORCHESTRATION_ADAPTER_CONTRACT,
  createFakeClock,
  createFixtureMemoryAdapter,
  type AdmissionInput,
  type AdmissionResult,
  type ClaimLeaseInput,
  type ClaimLeaseResult,
  type MasterOrchestrationPersistenceAdapter,
  type OrchestrationClock,
  type OrchestrationJobRecord,
} from "./orchestration-adapters";

export {
  createDisarmedOrchestrationRuntime,
  prepareOrchestratedAction,
  runFixtureOrchestrationCycle,
  runOrchestrationAdmission,
  type OrchestrationRuntimeConfig,
  type OrchestrationStepResult,
} from "./orchestration-runtime";

export {
  KOMPIS_ALLOWLISTED_ACTIONS,
  KOMPIS_BRIDGE_CONTRACT_VERSION,
  KOMPIS_BRIDGE_DESIGN,
  isKompisAllowlistedAction,
  proposeKompisDomainCall,
  type KompisAllowlistedAction,
  type KompisBridgeAuditRecord,
  type KompisDomainCallProposal,
  type KompisDomainCallResult,
} from "./kompis-capability-bridge";

export {
  CROSS_DOMAIN_JOB_CONTRACTS,
  buildOperationalMetric,
  getRuntimeActivationSequence,
  type ActivationPrerequisite,
  type DomainActionResultContract,
  type DomainJobContract,
  type MetricTruth,
  type OperationalMetricReading,
} from "./cross-domain-contracts";

export {
  runAllCrossDomainFixtures,
  runFixtureF1,
  runFixtureF2,
  runFixtureF3,
  runFixtureF4,
  runFixtureF5,
  type FixtureFlowId,
  type FixtureFlowReport,
} from "./cross-domain-fixtures";

export {
  getKnowledgeSyncActivationNotes,
  listOperationalDomainHandoffs,
  type DomainHandoffSummary,
} from "./domain-handoffs";
