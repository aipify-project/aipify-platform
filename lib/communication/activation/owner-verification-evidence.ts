/**
 * Owner-confirmed verification evidence (2026-11-30).
 * Evidence only — does not authorize transport, sends, or schedule.
 */

export const OWNER_RESEND_VERIFICATION_CONFIRMED_AT = "2026-11-30" as const;

export const OWNER_RESEND_VERIFICATION = {
  sendingDomain: "aipify.ai",
  domainStatus: "verified",
  region: "eu-west-1",
  regionLabel: "Ireland",
  apiKeyOnAipifyPlatformProduction: true,
  apiKeyOnAipifyPlatformPreview: true,
  apiKeyOnAipifyPlatformIz5zProduction: true,
  apiKeyOnAipifyPlatformIz5zPreview: true,
  browserRecruitmentTrackWorks: true,
  recruitmentTrackUrl: "https://aipify.ai/r/email-salepartner",
  /** This assignment confirms verification evidence, not live-send authorization. */
  authorizesLiveSend: false,
  authorizesTransportFlag: false,
  authorizesNewsletterSchedule: false,
} as const;

export function isOwnerResendDnsAndKeyEvidenceComplete(): boolean {
  return (
    OWNER_RESEND_VERIFICATION.domainStatus === "verified" &&
    OWNER_RESEND_VERIFICATION.apiKeyOnAipifyPlatformProduction &&
    OWNER_RESEND_VERIFICATION.apiKeyOnAipifyPlatformIz5zProduction &&
    OWNER_RESEND_VERIFICATION.browserRecruitmentTrackWorks
  );
}
