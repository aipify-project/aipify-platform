import {
  buildMfaEnrollPath,
  buildMfaVerifyPath,
} from "@/lib/auth/two-factor/mfa-portal-routing";

export type TwoFactorStatus = {
  authenticated: boolean;
  enabled: boolean;
  required: boolean;
  confirmed_at: string | null;
  last_verified_at: string | null;
  session_verified: boolean;
  recovery_codes_remaining: number;
  needs_enrollment: boolean;
  needs_verification: boolean;
};

/**
 * Approved MFA session gate.
 *
 * Login gates Authenticator only when policy requires MFA (`required`).
 * Voluntary enrolled factors are preserved and never silently removed, but they
 * must not block ordinary APP / seller email-OTP (or password) sign-in.
 * Platform/SUPER remain required, so those actors enroll or verify when Core says so.
 * Never treat email OTP as AAL2 — this only decides whether to redirect to TOTP.
 */
export function sessionNeedsTwoFactorGate(status: TwoFactorStatus): boolean {
  if (!status.authenticated) return false;
  if (status.needs_enrollment) return true;
  // Optional enrollment: Core may still report needs_verification until SQL V3;
  // APP/seller login must not challenge when MFA is not policy-required.
  if (status.needs_verification && status.required) return true;
  return false;
}

export function twoFactorRedirectPath(
  status: TwoFactorStatus,
  nextPath?: string | null
): string | null {
  if (!sessionNeedsTwoFactorGate(status)) return null;

  if (status.needs_enrollment) {
    return buildMfaEnrollPath(nextPath);
  }

  return buildMfaVerifyPath(nextPath);
}
