export {
  CIC_CATEGORIES,
  CIC_CONNECTION_STATUSES,
  CIC_PROVIDER_IDS,
  type CicAdapterContract,
  type CicBrandAssetStatus,
  type CicCapability,
  type CicCategoryIcon,
  type CicCategoryId,
  type CicConnectionStatus,
  type CicConnectionViewModel,
  type CicProviderCapabilities,
  type CicProviderDefinition,
  type CicProviderId,
} from "./types";

export {
  CIC_PROVIDER_REGISTRY,
  assertCicRegistryComplete,
  buildPhaseAAdapterContract,
  filterCicProviders,
  getCicProvider,
  listCicProviders,
} from "./registry";

export { cicPhaseADisplayStatus, cicStatusToAipifyKind } from "./status";

export {
  CIC_PHASE_B_WIZARD_PROVIDERS,
  CIC_WIZARD_STEPS,
  CIC_WIZARD_STEP_DEFS,
  advanceCicWizardStep,
  createCicWizardSession,
  isCicPhaseBWizardProvider,
  refreshWizardDisabledReason,
  retreatCicWizardStep,
  type CicWizardSession,
  type CicWizardStepId,
} from "./wizard";

export {
  emptyCicConnectionKpis,
  toCicConnectionPublicView,
  assertConnectionTenantBound,
  type CicConnectionKpis,
  type CicConnectionPublicView,
  type CicConnectionRecord,
} from "./connection-model";

export {
  admitInboxEvent,
  cicEventDedupeKey,
  fingerprintPayload,
  verifyHmacSha256Hex,
  type CicInboxEvent,
} from "./event-inbox";

export {
  buildCanonicalProductId,
  buildCanonicalSaleId,
  type CicCanonicalProduct,
  type CicCanonicalSale,
} from "./canonical";

export { planProductImport, type CicImportCandidate } from "./import-model";

export {
  reconcileDualSourceSale,
  type CicReconcileDecision,
  type CicSaleSourceRef,
} from "./dual-source-reconcile";

export {
  buildAgent1VerifiedPaymentHandoff,
  buildAgent1RefundHandoff,
  cicProviderToMerchantConversionProvider,
} from "./payment-handoff";

export {
  assertAllProvidersHaveAdapters,
  getCicAdapter,
  listPendingAdapterIds,
} from "./adapters";

export {
  listCicAdapterStatuses,
  type CicAdapterLaneStatus,
  type CicAdapterStatusRow,
} from "./adapter-status";
