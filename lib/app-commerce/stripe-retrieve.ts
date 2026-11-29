/**
 * Server-side Stripe object retrieve.
 * TEST retrieve requires a test secret. LIVE retrieve requires sk_live_ or rk_live_.
 * Never logs secrets. Prefix checks are format-only.
 */

import {
  classifyStripeApiFailure,
  isStripeSecretLiveMode,
  isStripeSecretTestMode,
  redactStripeSecrets,
} from "./checkout-policy";

const STRIPE_API = "https://api.stripe.com/v1";

export type StripePriceProof = {
  id: string;
  livemode: boolean;
  active: boolean;
  currency: string;
  unitAmount: number | null;
  type: string | null;
  recurringInterval: string | null;
  recurringIntervalCount: number | null;
  taxBehavior: string | null;
  productId: string | null;
};

export type StripeRetrieveMode = "test" | "live";

export type StripeRetrieveFailureReason =
  | "secret_missing"
  | "secret_not_test_mode"
  | "secret_not_live_mode"
  | "price_id_invalid"
  | "product_id_invalid"
  | "permission_denied"
  | "retrieve_failed";

export type StripeProductProof = {
  id: string;
  livemode: boolean;
  active: boolean;
  name: string | null;
};

class StripeRetrieveError extends Error {
  readonly reason: StripeRetrieveFailureReason;
  readonly missingPermission: string | null;

  constructor(
    reason: StripeRetrieveFailureReason,
    message: string,
    missingPermission: string | null = null
  ) {
    super(message);
    this.reason = reason;
    this.missingPermission = missingPermission;
  }
}

function secretMatchesMode(
  secret: string | undefined,
  mode: StripeRetrieveMode
): { ok: true; secret: string } | { ok: false; reason: StripeRetrieveFailureReason } {
  if (!secret) return { ok: false, reason: "secret_missing" };
  if (mode === "live") {
    if (!isStripeSecretLiveMode(secret) || isStripeSecretTestMode(secret)) {
      return { ok: false, reason: "secret_not_live_mode" };
    }
    return { ok: true, secret };
  }
  if (!isStripeSecretTestMode(secret)) return { ok: false, reason: "secret_not_test_mode" };
  return { ok: true, secret };
}

async function stripeGet<T>(path: string, secret: string): Promise<T> {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
    cache: "no-store",
  });
  const data = (await res.json()) as T & {
    error?: { message?: string; code?: string; type?: string };
  };
  if (!res.ok) {
    const classified = classifyStripeApiFailure({
      status: res.status,
      code: data.error?.code,
      type: data.error?.type,
      message: data.error?.message,
    });
    if (classified.kind === "permission_denied") {
      throw new StripeRetrieveError(
        "permission_denied",
        classified.message,
        classified.missingPermission
      );
    }
    throw new StripeRetrieveError("retrieve_failed", classified.message);
  }
  return data;
}

function retrieveFailure(
  error: unknown
): {
  ok: false;
  reason: StripeRetrieveFailureReason;
  message?: string;
  missingPermission?: string | null;
} {
  if (error instanceof StripeRetrieveError) {
    return {
      ok: false,
      reason: error.reason,
      message: redactStripeSecrets(error.message),
      missingPermission: error.missingPermission,
    };
  }
  return {
    ok: false,
    reason: "retrieve_failed",
    message: error instanceof Error ? redactStripeSecrets(error.message) : "retrieve_failed",
  };
}

export async function retrieveStripePriceProof(input: {
  priceId: string;
  secret?: string;
  mode?: StripeRetrieveMode;
}): Promise<
  | { ok: true; price: StripePriceProof }
  | { ok: false; reason: StripeRetrieveFailureReason; message?: string; missingPermission?: string | null }
> {
  const secretCheck = secretMatchesMode(input.secret ?? process.env.STRIPE_SECRET_KEY, input.mode ?? "test");
  if (!secretCheck.ok) return { ok: false, reason: secretCheck.reason };
  if (!input.priceId.startsWith("price_")) return { ok: false, reason: "price_id_invalid" };

  try {
    const raw = await stripeGet<{
      id: string;
      livemode?: boolean;
      active?: boolean;
      currency?: string;
      unit_amount?: number | null;
      type?: string;
      tax_behavior?: string | null;
      product?: string;
      recurring?: { interval?: string; interval_count?: number } | null;
    }>(`/prices/${encodeURIComponent(input.priceId)}`, secretCheck.secret);

    return {
      ok: true,
      price: {
        id: raw.id,
        livemode: raw.livemode === true,
        active: raw.active === true,
        currency: (raw.currency ?? "").toUpperCase(),
        unitAmount: typeof raw.unit_amount === "number" ? raw.unit_amount : null,
        type: raw.type ?? null,
        recurringInterval: raw.recurring?.interval ?? null,
        recurringIntervalCount:
          typeof raw.recurring?.interval_count === "number" ? raw.recurring.interval_count : null,
        taxBehavior: raw.tax_behavior ?? null,
        productId: typeof raw.product === "string" ? raw.product : null,
      },
    };
  } catch (e) {
    return retrieveFailure(e);
  }
}

export async function retrieveStripeProductProof(input: {
  productId: string;
  secret?: string;
  mode?: StripeRetrieveMode;
}): Promise<
  | { ok: true; product: StripeProductProof }
  | { ok: false; reason: StripeRetrieveFailureReason; message?: string; missingPermission?: string | null }
> {
  const secretCheck = secretMatchesMode(input.secret ?? process.env.STRIPE_SECRET_KEY, input.mode ?? "test");
  if (!secretCheck.ok) return { ok: false, reason: secretCheck.reason };
  if (!input.productId.startsWith("prod_")) return { ok: false, reason: "product_id_invalid" };

  try {
    const raw = await stripeGet<{
      id: string;
      livemode?: boolean;
      active?: boolean;
      name?: string | null;
    }>(`/products/${encodeURIComponent(input.productId)}`, secretCheck.secret);

    return {
      ok: true,
      product: {
        id: raw.id,
        livemode: raw.livemode === true,
        active: raw.active === true,
        name: raw.name ?? null,
      },
    };
  } catch (e) {
    return retrieveFailure(e);
  }
}

/** Expected Core binding for V6/V7 Starter Sandbox. */
export const SALES_PARTNER_STARTER_STRIPE_BINDING = {
  productKey: "sales_partner_commercial",
  licenseLevelKey: "starter",
  offerId: "sales_partner_commercial_starter_month_nok",
  stripeProductId: "prod_ViTvt43tRKdImX",
  stripePriceId: "price_1Uh2xcJYPkrdM68VKKc4Y2hJ",
  currency: "NOK",
  unitAmountMinor: 49900,
  interval: "month",
  taxBehaviorExclusive: true,
  maxActiveSellers: 10,
} as const;

export function evaluateStarterStripeBindingProof(input: {
  price: StripePriceProof;
  product: StripeProductProof;
}): { ok: true } | { ok: false; failures: string[] } {
  const failures: string[] = [];
  const exp = SALES_PARTNER_STARTER_STRIPE_BINDING;
  if (input.price.livemode) failures.push("price_livemode_true");
  if (input.product.livemode) failures.push("product_livemode_true");
  if (!input.price.active) failures.push("price_inactive");
  if (!input.product.active) failures.push("product_inactive");
  if (input.price.id !== exp.stripePriceId) failures.push("price_id_mismatch");
  if (input.product.id !== exp.stripeProductId) failures.push("product_id_mismatch");
  if (input.price.productId !== exp.stripeProductId) failures.push("price_product_link_mismatch");
  if (input.price.currency !== exp.currency) failures.push("currency_mismatch");
  if (input.price.unitAmount !== exp.unitAmountMinor) failures.push("unit_amount_mismatch");
  if (input.price.recurringInterval !== exp.interval) failures.push("interval_mismatch");
  if (input.price.recurringIntervalCount !== 1) failures.push("interval_count_mismatch");
  if (input.price.taxBehavior && input.price.taxBehavior !== "exclusive") {
    failures.push("tax_behavior_not_exclusive");
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures };
}

/** LIVE Starter catalog (IDs filled only after owner YES + Stripe retrieve livemode=true). */
export const SALES_PARTNER_STARTER_LIVE_BINDING_SPEC = {
  productKey: "sales_partner_commercial",
  licenseLevelKey: "starter",
  offerId: "sales_partner_commercial_starter_month_nok",
  currency: "NOK",
  unitAmountMinor: 49900,
  interval: "month",
  taxBehaviorExclusive: true,
  maxActiveSellers: 10,
  forbiddenTestPriceId: SALES_PARTNER_STARTER_STRIPE_BINDING.stripePriceId,
  forbiddenTestProductId: SALES_PARTNER_STARTER_STRIPE_BINDING.stripeProductId,
} as const;

/** Public Stripe object IDs — not secrets. Bound in Production Core via SQL B after owner YES. */
export const SALES_PARTNER_STARTER_LIVE_BINDING = {
  ...SALES_PARTNER_STARTER_LIVE_BINDING_SPEC,
  stripeProductId: "prod_ViYmbLiCW9Ziyi",
  stripePriceId: "price_1Uh7ejJYPkrdM68VJQBydK4H",
} as const;

export function evaluateProductionStarterLiveBindingProof(input: {
  price: StripePriceProof;
  product: StripeProductProof;
  livePriceId: string;
  liveProductId: string;
}): { ok: true } | { ok: false; failures: string[] } {
  const failures: string[] = [];
  const exp = SALES_PARTNER_STARTER_LIVE_BINDING_SPEC;
  if (!input.price.livemode) failures.push("price_livemode_false");
  if (!input.product.livemode) failures.push("product_livemode_false");
  if (input.price.id === exp.forbiddenTestPriceId) failures.push("test_price_id_forbidden");
  if (input.product.id === exp.forbiddenTestProductId) failures.push("test_product_id_forbidden");
  if (!input.price.active) failures.push("price_inactive");
  if (!input.product.active) failures.push("product_inactive");
  if (input.price.id !== input.livePriceId) failures.push("price_id_mismatch");
  if (input.product.id !== input.liveProductId) failures.push("product_id_mismatch");
  if (input.price.productId !== input.liveProductId) failures.push("price_product_link_mismatch");
  if (input.price.currency !== exp.currency) failures.push("currency_mismatch");
  if (input.price.unitAmount !== exp.unitAmountMinor) failures.push("unit_amount_mismatch");
  if (input.price.recurringInterval !== exp.interval) failures.push("interval_mismatch");
  if (input.price.recurringIntervalCount !== 1) failures.push("interval_count_mismatch");
  if (input.price.taxBehavior && input.price.taxBehavior !== "exclusive") {
    failures.push("tax_behavior_not_exclusive");
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures };
}
