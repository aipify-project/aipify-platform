import { isFetchNetworkError } from "@/lib/pwa/manifest-audit";

export type PasswordlessRequestFailure =
  | "required_fields"
  | "cooldown"
  | "rate_limited"
  | "delivery_failed"
  | "network"
  | "auth_failed";

/** Provider / SMTP send pacing — matches Auth smtp_max_frequency default of 60s. */
export const PASSWORDLESS_PROVIDER_SEND_RETRY_SECONDS = 60;

export type PasswordlessVerifyFailure =
  | "required_fields"
  | "invalid_code"
  | "expired_code"
  | "rate_limited"
  | "email_not_confirmed"
  | "network"
  | "session_expired"
  | "auth_failed";

/**
 * Map provider errors without leaking account existence.
 * Unknown-user on request is treated as accepted (anti-enumeration).
 */
export function classifyPasswordlessRequestFailure(
  message: string,
): PasswordlessRequestFailure | "unknown_account_soft" {
  const normalized = message.toLowerCase();

  if (isFetchNetworkError(message)) return "network";

  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("over_email_send_rate_limit") ||
    normalized.includes("429")
  ) {
    return "rate_limited";
  }

  if (
    normalized.includes("signups not allowed") ||
    normalized.includes("user not found") ||
    normalized.includes("unable to validate email") ||
    normalized.includes("email not found")
  ) {
    return "unknown_account_soft";
  }

  if (
    normalized.includes("error sending") ||
    normalized.includes("smtp") ||
    normalized.includes("mail")
  ) {
    return "delivery_failed";
  }

  return "auth_failed";
}

export function classifyPasswordlessVerifyFailure(
  message: string,
): PasswordlessVerifyFailure {
  const normalized = message.toLowerCase();

  if (isFetchNetworkError(message)) return "network";

  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("429")
  ) {
    return "rate_limited";
  }

  if (normalized.includes("email not confirmed")) {
    return "email_not_confirmed";
  }

  if (
    normalized.includes("refresh token") ||
    normalized.includes("invalid jwt") ||
    (normalized.includes("session expired") && !normalized.includes("otp"))
  ) {
    return "session_expired";
  }

  // Truncated / wrong-length OTP often surfaces as "expired or invalid".
  // Prefer invalid_code so the UI asks to re-check digits, not claim expiry.
  if (
    normalized.includes("invalid") ||
    normalized.includes("credentials") ||
    (normalized.includes("otp") && !normalized.includes("otp_expired")) ||
    (normalized.includes("token") && normalized.includes("invalid"))
  ) {
    return "invalid_code";
  }

  if (
    normalized.includes("otp_expired") ||
    normalized.includes("token has expired") ||
    (normalized.includes("expired") && !normalized.includes("invalid"))
  ) {
    return "expired_code";
  }

  if (normalized.includes("token") || normalized.includes("otp")) {
    return "invalid_code";
  }

  return "auth_failed";
}
