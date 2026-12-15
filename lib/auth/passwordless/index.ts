export {
  PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES,
  PASSWORDLESS_OTP_LENGTH,
  PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
  PASSWORDLESS_VERIFY_MAX_ATTEMPTS_WINDOW,
  isPasswordlessAuthPrimary,
  isPasswordlessAuthPrimaryPublic,
} from "./feature";

export {
  classifyPasswordlessRequestFailure,
  classifyPasswordlessVerifyFailure,
  PASSWORDLESS_PROVIDER_SEND_RETRY_SECONDS,
  type PasswordlessRequestFailure,
  type PasswordlessVerifyFailure,
} from "./classify";

export {
  isPlausibleSignInEmail,
  maskEmailForDisplay,
  normalizePasswordlessEmail,
  normalizePasswordlessOtpCode,
  parsePasswordlessRequestPayload,
  parsePasswordlessVerifyPayload,
} from "./normalize";

export {
  assertPasswordlessRequestAllowed,
  assertPasswordlessVerifyAllowed,
  recordPasswordlessRequest,
  recordPasswordlessVerifyAttempt,
  resetPasswordlessRateLimitForTests,
  type RateLimitDecision,
} from "./rate-limit";

export { isTrustedPasswordlessMutation, readClientIp } from "./origin";

export {
  getPasswordlessAuthCapabilityStatus,
  type PasswordlessAuthCapabilityStatus,
} from "./ops-status";
