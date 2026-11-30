export {
  SHARED_MARKETING_WRITES_ACTIVATED,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
  SHARED_MARKETING_CHANNELS,
  SHARED_MARKETING_FORMATS,
  getSharedMarketingFormat,
  validateSharedMarketingAssetUpload,
  buildChannelReferralHref,
  buildSharedMarketingPublishEvent,
  type SharedMarketingProgramKind,
  type SharedMarketingMediaKind,
  type SharedMarketingChannelKey,
  type SharedMarketingFormatKey,
  type SharedMarketingChannelDefinition,
  type SharedMarketingFormatDefinition,
  type SharedMarketingPublishEvent,
} from "./channel-formats";
export {
  planSharedMarketingPublicationNotifications,
  resolveSellerNoticeLocale,
  type PublicationNotice,
  type PublicationPlan,
  type PublicationSellerRecipient,
} from "./publication-notification";
export {
  SHARED_MARKETING_PRESENCE_EVENT_TYPE,
  buildPresenceArgsFromPublicationNotice,
  partitionNoticesByProgram,
  type PresenceNotificationWriteArgs,
} from "./presence-notification-adapter";
export {
  SHARED_MARKETING_E2E_CASES,
  STAGING_E2E_FIXTURE_IDS,
  evaluateChannelReady,
  API_ERROR_CODES,
  type E2ECase,
  type E2ECaseStatus,
  type ChannelReadyInput,
} from "./e2e-matrix";

export {
  SHARED_MARKETING_CHANNEL_BRAND_SRC,
  SHARED_MARKETING_CHANNEL_ASSET_GAP,
} from "./channel-brand-assets";
export { buildPlatformBannerLibraryLabels } from "./banner-library-labels";
export {
  resolveSharedMarketingCustomerNotice,
  programKindDisplayKey,
  type SharedMarketingPackageRow,
  type SharedMarketingPackagesResponse,
  type SharedMarketingCustomerNoticeKey,
} from "./packages";
export {
  metricOrUnavailable,
  formatChannelMetric,
  buildEmptyChannelStats,
  type ChannelMetricValue,
  type SharedMarketingChannelStatsRow,
} from "./channel-stats";
