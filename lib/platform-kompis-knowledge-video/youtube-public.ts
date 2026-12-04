/**
 * Public YouTube publishing is owned by Agent 3 / communications — separate from
 * internal Platform video distribution. Unlisted is not access control.
 */

export const KOMPIS_PUBLIC_YOUTUBE_CONTRACT = {
  ownerAgent: "agent_3" as const,
  requiresSeparateExplicitPublishChoice: true,
  unlistedIsNotAccessControl: true,
  channelCreationForbiddenWithoutOwnerAction: true,
  oauthSecretsForbiddenInThisJob: true,
  paidSubscriptionForbiddenWithoutOwnerAction: true,
  /** Manual approved video ID works without a new API connection. */
  manualApprovedVideoIdSupported: true,
  thirdPartyTrackingRequiresConsent: true,
  branding: "Aipify" as const,
  requireRoleBasedAccessAnd2fa: true,
} as const;

export function mayTreatUnlistedYoutubeAsPrivateAccess(): false {
  return false;
}

export function publicYoutubePublishRequiresSeparateApproval(
  internalStatus: string,
  publicPublishApproved: boolean,
): boolean {
  return internalStatus === "published_public" ? publicPublishApproved === true : false;
}
