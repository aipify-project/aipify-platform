/**
 * Production checkout stays closed until owner YES sets
 * AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1 (never TEST flags).
 * TEST checkout requires an explicit preview/dev env gate
 * and must never open solely because a Stripe key exists.
 */

export type CommerceCheckoutGate = {
  checkoutEnabled: boolean;
  productionCheckoutClosed: true;
  environment: "production" | "preview" | "development" | "test" | "unknown";
  reasons: string[];
};

export type CommerceEnv = Record<string, string | undefined>;

function resolveEnvironment(env: CommerceEnv = process.env): CommerceCheckoutGate["environment"] {
  const vercel = env.VERCEL_ENV;
  if (vercel === "production" || vercel === "preview" || vercel === "development") return vercel;
  if (env.NODE_ENV === "test") return "test";
  if (env.NODE_ENV === "production") return "production";
  if (env.NODE_ENV === "development") return "development";
  return "unknown";
}

/**
 * Hard gate for APP Commerce checkout.
 * - Production: closed unless AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1.
 *   AIPIFY_APP_COMMERCE_TEST_CHECKOUT never opens Production.
 * - Elsewhere: only when AIPIFY_APP_COMMERCE_TEST_CHECKOUT=1.
 */
export function resolveAppCommerceCheckoutGate(
  env: CommerceEnv = process.env
): CommerceCheckoutGate {
  const environment = resolveEnvironment(env);
  const reasons: string[] = [];
  const explicitOpen = env.AIPIFY_APP_COMMERCE_TEST_CHECKOUT === "1";
  const forceClosed = env.AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED === "0";
  const productionOwnerOpen = env.AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED === "1";

  if (environment === "production") {
    if (forceClosed || !productionOwnerOpen) {
      reasons.push("production_checkout_closed");
      return { checkoutEnabled: false, productionCheckoutClosed: true, environment, reasons };
    }
    reasons.push("production_checkout_owner_yes");
    return { checkoutEnabled: true, productionCheckoutClosed: true, environment, reasons };
  }

  if (forceClosed) {
    reasons.push("explicit_checkout_disabled");
    return { checkoutEnabled: false, productionCheckoutClosed: true, environment, reasons };
  }

  if (!explicitOpen) {
    reasons.push("test_checkout_flag_required");
    return { checkoutEnabled: false, productionCheckoutClosed: true, environment, reasons };
  }

  reasons.push("test_checkout_enabled");
  return { checkoutEnabled: true, productionCheckoutClosed: true, environment, reasons };
}

export function isAppCommerceCheckoutEnabled(env: CommerceEnv = process.env): boolean {
  return resolveAppCommerceCheckoutGate(env).checkoutEnabled;
}

/** Stripe live keys must never open TEST checkout through this path. */
export function isStripeSecretTestMode(secret: string | undefined): boolean {
  if (!secret) return false;
  return secret.startsWith("sk_test_");
}

export function isStripeSecretLiveMode(secret: string | undefined): boolean {
  if (!secret) return false;
  return secret.startsWith("sk_live_");
}

export function isCommercePurchaseOrganizationAllowed(
  organizationId: string,
  env: CommerceEnv = process.env
): boolean {
  const allowed = env.AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID?.trim();
  if (!allowed || !organizationId) return false;
  return allowed === organizationId;
}
