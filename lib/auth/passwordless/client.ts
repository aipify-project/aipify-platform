/**
 * Client-safe passwordless exports — no node:crypto / server rate-limit.
 */

export {
  PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES,
  PASSWORDLESS_OTP_LENGTH,
  PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
  isPasswordlessAuthPrimaryPublic,
} from "./feature";

export type {
  PasswordlessRequestFailure,
  PasswordlessVerifyFailure,
} from "./classify";

export {
  maskEmailForDisplay,
  normalizePasswordlessEmail,
  normalizePasswordlessOtpCode,
} from "./normalize";
