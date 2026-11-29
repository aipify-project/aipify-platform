/**
 * Server-side Stripe object retrieve (TEST-mode proof).
 * Never logs secrets. Rejects non-sk_test secrets.
 */

import { isStripeSecretTestMode } from "./checkout-policy";

const STRIPE_API = "https://api.stripe.com/v1";

export type StripePriceProof = {
  id: string;
  livemode: boolean;
  active: boolean;
  currency: string;
  unitAmount: number | null;
  type: string | null;
  recurringInterval: string | null;
  taxBehavior: string | null;
  productId: string | null;
};

export type StripeProductProof = {
  id: string;
  livemode: boolean;
  active: boolean;
  name: string | null;
};

async function stripeGet<T>(path: string, secret: string): Promise<T> {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
    cache: "no-store",
  });
  const data = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data.error?.message ?? "stripe_retrieve_failed");
  }
  return data;
}

export async function retrieveStripePriceProof(input: {
  priceId: string;
  secret?: string;
}): Promise<
  | { ok: true; price: StripePriceProof }
  | { ok: false; reason: "secret_missing" | "secret_not_test_mode" | "price_id_invalid" | "retrieve_failed"; message?: string }
> {
  const secret = input.secret ?? process.env.STRIPE_SECRET_KEY;
  if (!secret) return { ok: false, reason: "secret_missing" };
  if (!isStripeSecretTestMode(secret)) return { ok: false, reason: "secret_not_test_mode" };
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
      recurring?: { interval?: string } | null;
    }>(`/prices/${encodeURIComponent(input.priceId)}`, secret);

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
        taxBehavior: raw.tax_behavior ?? null,
        productId: typeof raw.product === "string" ? raw.product : null,
      },
    };
  } catch (e) {
    return {
      ok: false,
      reason: "retrieve_failed",
      message: e instanceof Error ? e.message : "retrieve_failed",
    };
  }
}

export async function retrieveStripeProductProof(input: {
  productId: string;
  secret?: string;
}): Promise<
  | { ok: true; product: StripeProductProof }
  | { ok: false; reason: "secret_missing" | "secret_not_test_mode" | "product_id_invalid" | "retrieve_failed"; message?: string }
> {
  const secret = input.secret ?? process.env.STRIPE_SECRET_KEY;
  if (!secret) return { ok: false, reason: "secret_missing" };
  if (!isStripeSecretTestMode(secret)) return { ok: false, reason: "secret_not_test_mode" };
  if (!input.productId.startsWith("prod_")) return { ok: false, reason: "product_id_invalid" };

  try {
    const raw = await stripeGet<{
      id: string;
      livemode?: boolean;
      active?: boolean;
      name?: string | null;
    }>(`/products/${encodeURIComponent(input.productId)}`, secret);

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
    return {
      ok: false,
      reason: "retrieve_failed",
      message: e instanceof Error ? e.message : "retrieve_failed",
    };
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
  if (input.price.taxBehavior && input.price.taxBehavior !== "exclusive") {
    failures.push("tax_behavior_not_exclusive");
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures };
}
