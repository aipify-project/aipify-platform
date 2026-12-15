/**
 * Sealed Master Registry + orchestration contracts (PKG-M0).
 * Agent 2 owns this module. Other agents import from here only.
 */

export {
  MASTER_REGISTRY_CONTRACT_VERSION,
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
