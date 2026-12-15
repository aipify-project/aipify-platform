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

export {
  validateCicProductPublish,
  validateCicProductPublishBulk,
  type CicPublishCandidate,
  type CicPublishGateIssue,
  type CicPublishGateResult,
} from "./publish-gate";

export {
  CIC_ATTRIBUTION_POLICY_VERSION,
  defaultCicAttributionPolicyProposal,
  evaluateCicAttributionEligibility,
  type CicAttributionDecision,
  type CicAttributionEvidence,
  type CicAttributionPolicyProposal,
  type CicAttributionTouchModel,
} from "./attribution-policy";

export {
  buildCicCollectionShareLink,
  buildCicGeneralStoreReferralLink,
  buildCicProductShareLink,
  filterAuthorizedPublishedProducts,
  validateCicSellerCollection,
  type CicSellerCollection,
  type CicSellerLinkKind,
  type CicSellerShareLink,
} from "./seller-collections";

export {
  decideCommissionSyncOverwrite,
  type CicCommissionSnapshot,
  type CicSyncCommissionDecision,
} from "./commission-snapshot";

export {
  prepareCicAuthorizeFlow,
  type CicAuthorizePrep,
} from "./authorize-prep";

export {
  CIC_MASTER_REGISTRY_CONSUMER,
  CIC_MASTER_REGISTRY_ENGINE_ID,
  admitCicProviderEventViaMasterRegistry,
  admitCicWebhookEvent,
  buildCicMasterRegistryContributionProposal,
  buildCicWebhookConnectionRecord,
  gateCicSyncJobViaMasterRegistry,
  getCicMasterEngineDescriptor,
  prepareCicSyncJobViaMasterRegistry,
  previewCicMasterRegistryContribution,
  type CicWebhookAdmitResult,
} from "./master-registry-bridge";

export {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV,
  CIC_VAULT_PROVIDER_KEYS,
  getShopifyPlatformAppEnv,
  resolveCicLiveOAuthVaultActivated,
} from "./live-oauth-vault-gate";

export type { CicLiveCredentials } from "./adapters/live-credentials";

export {
  cicScopeLabelKey,
  mapCicScopesToLabelKeys,
  type CicScopeLabelKey,
} from "./scope-labels";

export {
  verifyShopifyOAuthCallbackHmac,
  verifyShopifyWebhookHmacBase64,
} from "./shopify-hmac";

export {
  assertNoForbiddenShopifyCustomerFields,
  extractShopifyAttributionOrderSlice,
  redactShopifyCompliancePayloadForAudit,
} from "./shopify-privacy-minimize";
export {
  buildShopifyComplianceDurablePlan,
  isShopifyComplianceVaultDeleteAuthorized,
  runShopifyComplianceDurable,
  SHOPIFY_COMPLIANCE_DURABLE_TOPICS,
  SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV,
} from "./shopify-compliance-durable";

export {
  assertCapacityMatchesCoreRequirements,
  listShopifySalesPartnerCapacityPackages,
  mayUseShopifyBillingApi,
  SHOPIFY_APP_STORE_BILLING_STRATEGY,
  SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES,
  shopifyInstallEntitlementAuthority,
} from "./shopify-billing-core-contract";

export {
  OPERATIONAL_REGISTER_PERSISTENCE,
  archiveOperationalProduct,
  clearOperationalRegisterForTests,
  getOperationalCollection,
  listOperationalCollections,
  listOperationalProducts,
  listPublishedOperationalProducts,
  upsertOperationalCollection,
  upsertOperationalProduct,
  type OperationalCollectionRow,
  type OperationalProductRow,
} from "./operational-register";

export type {
  CicLaunchPriority,
  CicLaunchVisibility,
} from "./types";
