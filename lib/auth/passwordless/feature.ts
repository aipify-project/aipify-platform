/**
 * Passwordless auth rollout gate.
 * Primary OTP flow is on by default; password remains available until cutover YES.
 * Set AUTH_PASSWORDLESS_PRIMARY=0 to force password-first UI without removing APIs.
 */

export function isPasswordlessAuthPrimary(): boolean {
  const raw = process.env.AUTH_PASSWORDLESS_PRIMARY?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  return true;
}

/** Client-readable mirror — no secrets. */
export function isPasswordlessAuthPrimaryPublic(): boolean {
  const raw = process.env.NEXT_PUBLIC_AUTH_PASSWORDLESS_PRIMARY?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "on") return true;
  return isPasswordlessAuthPrimary();
}

export const PASSWORDLESS_OTP_LENGTH = 6;
/** UI guidance — actual Supabase default may be 3600s until provider YES. */
export const PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES = 10;
export const PASSWORDLESS_RESEND_COOLDOWN_SECONDS = 60;
export const PASSWORDLESS_VERIFY_MAX_ATTEMPTS_WINDOW = 5;
