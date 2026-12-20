/**
 * Public seller application — client-safe auth/submit helpers.
 * Cookie session is the source of truth; Auth network lookups are bounded.
 */

import {
  canonicalizeSellerJourneyPath,
  withSellerJourneyLocale,
} from "./canonical-seller-destination";

export const GP_SELLER_ONBOARDING_MIN_MS = 15_000;
export const GP_SELLER_SIGNUP_FETCH_TIMEOUT_MS = 45_000;
export const GP_SELLER_AUTH_STEP_TIMEOUT_MS = 12_000;
export const GP_SELLER_ONBOARDING_REDIRECT_WATCHDOG_MS = 8_000;

export function remainingSellerOnboardingWaitMs(
  startedAt: number,
  now = Date.now(),
  minMs = GP_SELLER_ONBOARDING_MIN_MS,
): number {
  return Math.max(0, minMs - (now - startedAt));
}

export const GP_FORM_STARTED_AT_KEY = "aipify.growth_partner_application_form_started_at.v1";

export function sellerApplicantFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/).filter(Boolean)[0] ?? "";
  return first.replace(/[<>]/g, "").slice(0, 40);
}

export function formatOnboardingThanks(
  template: string,
  fallback: string,
  firstName: string,
): string {
  if (!firstName) return fallback;
  return template.replace("{firstName}", firstName);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label = "timeout",
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function resolveSellerOnboardingContinueHref(
  path: string | null | undefined,
  hostname?: string | null,
  locale?: string | null,
): string {
  const safe = withSellerJourneyLocale(
    canonicalizeSellerJourneyPath(path && path.startsWith("/") ? path : null),
    locale,
  );
  const host = (hostname ?? "").split(":")[0]?.toLowerCase() ?? "";
  if (host === "aipify.ai" || host === "www.aipify.ai") {
    return `https://app.aipify.ai${safe}`;
  }
  return safe;
}

export function isSellerSignupAuthError(message: string | null | undefined): boolean {
  return (message ?? "").trim().toLowerCase() === "authentication required";
}
