/**
 * Sanitized passwordless auth status for Control Center / Presence consumers.
 * No invented healthy state — configured ≠ verified ≠ operational.
 */

export type PasswordlessAuthCapabilityStatus = {
  capability: "passwordless_email_otp";
  codePathConfigured: true;
  provider: "supabase_auth_email_otp";
  shouldCreateUserOnSignIn: false;
  robotsOrCron: false;
  otpDeliveryVerified: false | "unknown";
  ownerLoginVerified: false | "unknown";
  providerTemplateConfigured: "unknown";
  notes: readonly string[];
};

export function getPasswordlessAuthCapabilityStatus(): PasswordlessAuthCapabilityStatus {
  return {
    capability: "passwordless_email_otp",
    codePathConfigured: true,
    provider: "supabase_auth_email_otp",
    shouldCreateUserOnSignIn: false,
    robotsOrCron: false,
    otpDeliveryVerified: "unknown",
    ownerLoginVerified: "unknown",
    providerTemplateConfigured: "unknown",
    notes: [
      "Requires Supabase Magic Link / OTP email templates to include {{ .Token }}",
      "Requires owner YES for provider OTP expiry (proposed 10 minutes) if changing from default",
      "Password fallback remains until YES_AUTH_PASSWORDLESS_PRODUCTION_CUTOVER_V1",
      "MFA/TOTP still required after OTP where policy applies",
    ],
  };
}
