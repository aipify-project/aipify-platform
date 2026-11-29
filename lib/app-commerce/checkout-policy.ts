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

/**
 * Prefix classification only — not proof the key is valid, authorized, or permitted.
 * Production LIVE: sk_live_ or rk_live_.
 * TEST: sk_test_ or rk_test_.
 * Reject pk_* and unknown types.
 */
export type StripeSecretKind =
  | "missing"
  | "sk_live"
  | "rk_live"
  | "sk_test"
  | "rk_test"
  | "pk"
  | "unknown";

export function classifyStripeSecret(secret: string | undefined): StripeSecretKind {
  if (!secret) return "missing";
  if (secret.startsWith("sk_live_")) return "sk_live";
  if (secret.startsWith("rk_live_")) return "rk_live";
  if (secret.startsWith("sk_test_")) return "sk_test";
  if (secret.startsWith("rk_test_")) return "rk_test";
  if (secret.startsWith("pk_")) return "pk";
  return "unknown";
}

/** Stripe live keys must never open TEST checkout through this path. */
export function isStripeSecretTestMode(secret: string | undefined): boolean {
  const kind = classifyStripeSecret(secret);
  return kind === "sk_test" || kind === "rk_test";
}

export function isStripeSecretLiveMode(secret: string | undefined): boolean {
  const kind = classifyStripeSecret(secret);
  return kind === "sk_live" || kind === "rk_live";
}

/** Production checkout accepts restricted or standard LIVE secrets only. */
export function isProductionStripeLiveSecret(secret: string | undefined): boolean {
  return isStripeSecretLiveMode(secret) && !isStripeSecretTestMode(secret);
}

const STRIPE_SECRET_LIKE = /\b(?:sk|rk|pk|whsec)_[A-Za-z0-9_]+/g;

export function redactStripeSecrets(text: string): string {
  return text.replace(STRIPE_SECRET_LIKE, "[redacted]");
}

export type StripeApiFailureClass =
  | {
      kind: "permission_denied";
      status: number;
      stripeCode: string | null;
      missingPermission: string | null;
      message: string;
    }
  | {
      kind: "request_failed";
      status: number;
      stripeCode: string | null;
      message: string;
    };

export function classifyStripeApiFailure(input: {
  status: number;
  code?: string | null;
  type?: string | null;
  message?: string | null;
}): StripeApiFailureClass {
  const raw = typeof input.message === "string" ? input.message : "";
  const permissionMatch = raw.match(/permission '([^']+)'/i);
  const missingPermission = permissionMatch?.[1] && !/^(sk|rk|pk)_/i.test(permissionMatch[1])
    ? permissionMatch[1]
    : null;
  const stripeCode = input.code && input.code.trim() ? input.code.trim() : null;
  const message = redactStripeSecrets(raw) || "Stripe request failed";
  const permissionDenied =
    input.status === 403 ||
    stripeCode === "secret_key_required" ||
    /does not have the required permissions/i.test(raw);

  if (permissionDenied) {
    return {
      kind: "permission_denied",
      status: input.status,
      stripeCode,
      missingPermission,
      message,
    };
  }
  return {
    kind: "request_failed",
    status: input.status,
    stripeCode,
    message,
  };
}

export function isCommercePurchaseOrganizationAllowed(
  organizationId: string,
  env: CommerceEnv = process.env
): boolean {
  const allowed = env.AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID?.trim();
  if (!allowed || !organizationId) return false;
  return allowed === organizationId;
}
