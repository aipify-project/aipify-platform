/**
 * Platform Marketing Center contracts (Agent 3).
 * Campaigns, segments, consent — no Production send without YES.
 */

export const MARKETING_CENTER_VERSION = "1.0.0" as const;
export const MARKETING_CENTER_SEND_ARMED = false as const;

export const MARKETING_CAMPAIGN_KINDS = [
  "newsletter",
  "product_recommendation",
  "upgrade",
  "cross_sell",
  "seller_announcement",
  "onboarding_nurture",
] as const;

export type MarketingCampaignKind = (typeof MARKETING_CAMPAIGN_KINDS)[number];

export const MARKETING_CAMPAIGN_LIFECYCLE = [
  "draft",
  "reviewed",
  "approved",
  "scheduled",
  "paused",
  "cancelled",
  "completed",
] as const;

export type MarketingCampaignLifecycle = (typeof MARKETING_CAMPAIGN_LIFECYCLE)[number];

export type MarketingSegmentId =
  | "app_customers_eligible"
  | "growth_partners_eligible"
  | "owned_module_unused"
  | "capacity_near_limit"
  | "seller_program_active"
  | "custom_snapshot";

export type MarketingConsentState = {
  marketingPermission: boolean;
  unsubscribed: boolean;
  suppressed: boolean;
  suppressionReason: "bounce" | "complaint" | "manual" | "legal" | null;
};

export type MarketingAudienceMember = {
  recipientRef: string;
  addressKey: string;
  locale: string;
  segments: readonly MarketingSegmentId[];
  consent: MarketingConsentState;
  isExternalMerchantSellerOnly: boolean;
};

export type MarketingCampaignDraft = {
  campaignId: string;
  kind: MarketingCampaignKind;
  name: string;
  locale: string;
  intro: string;
  productKeys: readonly string[];
  segmentIds: readonly MarketingSegmentId[];
  lifecycle: MarketingCampaignLifecycle;
  occurrenceKey: string | null;
  attribution: {
    utmCampaign: string;
    recruitTrackPath: "/r/email-salepartner";
    sellerCommissionOverwriteForbidden: true;
  };
  sendArmed: false;
  scheduleActivated: false;
};

export type MarketingAudiencePreview = {
  inputCount: number;
  eligibleCount: number;
  excludedUnsubscribed: number;
  excludedSuppressed: number;
  excludedNoConsent: number;
  excludedMerchantSellerOnly: number;
  duplicatesRemoved: number;
  localeBreakdown: Record<string, number>;
  eligibleCountVerified: false;
};
