/**
 * Website Page Studio V2 — A4 Operational Foundation.
 * Generalizes Page Studio building blocks on Website CMS contracts.
 * Live publication disarmed. Frozen Website Kompis public chain untouched.
 */

export {
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  WEBSITE_PAGE_KINDS,
  WEBSITE_PAGE_SECTION_IDS,
  type WebsitePageKind,
  type WebsitePageSectionId,
  type WebsitePageSectionState,
  type WebsitePageSeo,
  type WebsitePageMediaRef,
  type WebsitePageLocaleVariant,
  type WebsitePageDocument,
  type WebsitePageLifecycleStatus,
  type WebsitePageLifecycleRecord,
  type WebsitePageKompisAssistAction,
  type WebsitePageKompisAssistRequest,
  type WebsitePageKompisAssistResult,
  type WebsitePageStudioHandoff,
} from "./types";

export {
  isWebsitePageKind,
  isWebsitePageSectionId,
  requiredSectionsForKind,
  defaultSectionsForKind,
  sanitizeSectionsForKind,
  sanitizeMediaRefs,
  sanitizeWebsitePageDocument,
  type SanitizeWebsitePageDocumentResult,
} from "./schema";

export {
  WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
  createWebsitePageDraft,
  prepareWebsitePagePreview,
  requestWebsitePagePublishApproval,
  approveWebsitePagePublish,
  publishWebsitePageWithProofFixture,
  rollbackWebsitePageFixture,
  type LifecycleStepResult,
} from "./lifecycle";

export {
  prepareWebsitePageKompisAssist,
  WEBSITE_PAGE_STUDIO_KOMPIS_TONE_HINTS,
} from "./kompis-assist";

export {
  buildWebsitePageStudioContributionProposal,
  previewWebsitePageStudioContribution,
} from "./contribution";

export {
  runWebsitePageStudioF1Fixture,
  type F1FixtureResult,
  type F1FixtureStep,
} from "./f1-fixture";

export {
  WEBSITE_PAGE_PREVIEW_BREAKPOINTS,
  projectWebsitePageBrandTokens,
  resolveWebsitePagePreviewWidth,
  type WebsitePageBrandTokens,
  type WebsitePagePreviewBreakpoint,
} from "./design-tokens";

export {
  validateWebsitePageMediaForTenant,
  type WebsitePageMediaValidation,
} from "./media";

export {
  adaptWebsitePageDocumentToCmsDrafts,
  type WebsiteCmsContentBlock,
  type WebsitePageCmsDraftPayload,
  type WebsitePageCmsAdapterResult,
} from "./cms-adapter";

export {
  generateIntelligentWebsiteFromIntent,
  type IntelligentGenerationInput,
  type IntelligentGenerationResult,
  type IntelligentWebsitePlan,
} from "./intelligent-generation";

export {
  reviseIntelligentWebsiteDocument,
  type IntelligentRevisionInput,
  type IntelligentRevisionResult,
} from "./intelligent-revision";

export {
  translateIntelligentWebsiteDocument,
  type IntelligentTranslationInput,
  type IntelligentTranslationResult,
} from "./intelligent-translation";

export {
  buildWebsitePageStudioLabels,
  type WebsitePageStudioLabels,
} from "./labels";

export {
  resolvePageStudioEntitlements,
  isPageStudioCapabilityActive,
  type PageStudioCapabilityId,
  type PageStudioEntitlementSnapshot,
} from "./entitlements";

export {
  resolvePageStudioCapabilityLinks,
  applyCapabilityLinksToDocument,
  type PageStudioCapabilityLinks,
} from "./capability-integration";

export {
  assertAipifyFooterLocked,
  applyWhiteLabelRecruitmentBranding,
  type WhiteLabelRecruitmentBranding,
} from "./white-label";

export {
  attachWebsitePageMedia,
  removeWebsitePageMedia,
} from "./media-attach";

export {
  PAGE_STUDIO_LIVE_PUBLICATION_OWNER_YES_ARMED,
  PAGE_STUDIO_LIVE_PUBLICATION_YES_TOKEN,
  isPageStudioLivePublicationArmed,
} from "./live-publication-arm";

export {
  moveWebsitePageSection,
  setWebsitePageSectionVisible,
  applyWebsitePageDesignPatch,
} from "./section-layout";
