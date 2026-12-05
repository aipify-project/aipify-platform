/**
 * Guest Stripe Checkout Session factory — reuses commerce Stripe transport.
 * No Aipify registration required. Never trusts client price/amount/tenant.
 * Invoked only when public checkout gate is open (owner YES).
 */

import {
  classifyStripeApiFailure,
  isProductionStripeLiveSecret,
  isStripeSecretTestMode,
  redactStripeSecrets,
} from "@/lib/app-commerce/checkout-policy";
import type { PublishedCommercePrice, PublishedCommerceProduct } from "@/lib/app-commerce/types";
import type { PublicCheckoutPreparedIntent } from "./prepare-public-checkout";

const STRIPE_API = "https://api.stripe.com/v1";

async function stripeRequest<T>(
  path: string,
  body: Record<string, string>,
  secret: string,
  idempotencyKey?: string
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey.slice(0, 255);

  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "POST",
    headers,
    body: new URLSearchParams(body).toString(),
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
    throw new Error(classified.message);
  }
  return data;
}

export type GuestStripeSessionInput = {
  intent: PublicCheckoutPreparedIntent;
  product: PublishedCommerceProduct;
  price: PublishedCommercePrice;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string | null;
  locale?: string | null;
  /** Optional sales attribution already server-validated. */
  salesLinkCode?: string | null;
  env?: Record<string, string | undefined>;
};

export type GuestStripeSessionResult =
  | {
      ok: true;
      checkoutUrl: string;
      sessionId: string;
      purchaseRef: string;
      demoMode: false;
    }
  | {
      ok: true;
      demoMode: true;
      sessionId: string;
      purchaseRef: string;
      reason: "stripe_credentials_missing" | "stripe_mode_mismatch";
    }
  | {
      ok: false;
      error: "stripe_error" | "stripe_live_required" | "stripe_permission_denied" | "offer_not_purchasable";
      message: string;
    };

/**
 * Creates a hosted Stripe Checkout Session for an unauthenticated buyer.
 * Metadata carries purchase_ref + offer identity only — never invents org/customer UUIDs.
 */
export async function createGuestCommerceStripeCheckoutSession(
  input: GuestStripeSessionInput
): Promise<GuestStripeSessionResult> {
  const env = input.env ?? process.env;
  const secret = env.STRIPE_SECRET_KEY;
  const vercelEnv = env.VERCEL_ENV ?? (env.NODE_ENV === "production" ? "production" : "unknown");

  if (!input.price.stripePriceId?.startsWith("price_")) {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "Published offer is missing an authorized Stripe price.",
    };
  }

  if (vercelEnv === "production") {
    if (!isProductionStripeLiveSecret(secret)) {
      return {
        ok: false,
        error: "stripe_live_required",
        message: "Production guest checkout requires Stripe LIVE credentials.",
      };
    }
  } else if (!secret || !isStripeSecretTestMode(secret)) {
    return {
      ok: true,
      demoMode: true,
      sessionId: `guest_checkout_blocked_${Date.now()}`,
      purchaseRef: input.intent.purchaseRef,
      reason: secret ? "stripe_mode_mismatch" : "stripe_credentials_missing",
    };
  }

  const locale = (input.locale ?? "en").slice(0, 8);
  const body: Record<string, string> = {
    mode: "subscription",
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    "line_items[0][price]": input.price.stripePriceId,
    "line_items[0][quantity]": "1",
    payment_method_collection: "always",
    customer_creation: "always",
    billing_address_collection: "required",
    "tax_id_collection[enabled]": "true",
    allow_promotion_codes: "false",
    // Stripe Checkout locale when supported; UI locale stored in metadata separately.
    locale: mapStripeCheckoutLocale(locale),
  };

  if (input.customerEmail?.includes("@")) {
    body.customer_email = input.customerEmail.trim().slice(0, 320);
  }

  if (input.price.trialDays > 0) {
    body["subscription_data[trial_period_days]"] = String(input.price.trialDays);
  }

  const metadata: Record<string, string> = {
    aipify_checkout_channel: "public_guest",
    aipify_purchase_ref: input.intent.purchaseRef,
    commerce_offer_id: input.price.offerId,
    stripe_price_id: input.price.stripePriceId,
    product_key: input.product.productKey,
    plan_key: input.intent.planKey,
    product_family: input.intent.productFamily,
    billing_interval: input.intent.interval === "year" ? "annual" : "monthly",
    currency: input.price.currency,
    amount: String(input.price.amount),
    market: input.price.market,
    locale,
    idempotency_key: input.intent.idempotencyKey,
  };
  if (input.price.variantKey) metadata.variant_key = input.price.variantKey;
  if (input.salesLinkCode) metadata.sales_link_code = input.salesLinkCode.slice(0, 64);

  for (const [key, value] of Object.entries(metadata)) {
    if (!value) continue;
    body[`metadata[${key}]`] = value.slice(0, 500);
    body[`subscription_data[metadata][${key}]`] = value.slice(0, 500);
  }

  try {
    const session = await stripeRequest<{ id: string; url: string | null }>(
      "/checkout/sessions",
      body,
      secret!,
      `public-guest:${input.intent.idempotencyKey}:${input.intent.purchaseRef}`
    );
    if (!session.url) {
      return {
        ok: false,
        error: "stripe_error",
        message: "Stripe did not return a checkout URL.",
      };
    }
    return {
      ok: true,
      demoMode: false,
      checkoutUrl: session.url,
      sessionId: session.id,
      purchaseRef: input.intent.purchaseRef,
    };
  } catch (error) {
    const raw = error instanceof Error ? error.message : "Stripe checkout failed.";
    const classified = classifyStripeApiFailure({
      status: /permission|403/i.test(raw) ? 403 : 500,
      message: raw,
    });
    if (classified.kind === "permission_denied") {
      return {
        ok: false,
        error: "stripe_permission_denied",
        message: classified.missingPermission
          ? `Stripe restricted key is missing permission ${classified.missingPermission}.`
          : "Stripe restricted key is missing checkout permission.",
      };
    }
    return {
      ok: false,
      error: "stripe_error",
      message: redactStripeSecrets(raw),
    };
  }
}

/** Stripe Checkout supported locales subset — never invent unsupported codes. */
function mapStripeCheckoutLocale(locale: string): string {
  const base = locale.toLowerCase().split("-")[0] ?? "en";
  const allowed = new Set([
    "auto",
    "bg",
    "cs",
    "da",
    "de",
    "el",
    "en",
    "es",
    "et",
    "fi",
    "fil",
    "fr",
    "hr",
    "hu",
    "id",
    "it",
    "ja",
    "ko",
    "lt",
    "lv",
    "ms",
    "mt",
    "nb",
    "nl",
    "pl",
    "pt",
    "ro",
    "ru",
    "sk",
    "sl",
    "sv",
    "th",
    "tr",
    "vi",
    "zh",
  ]);
  if (base === "no") return "nb";
  if (base === "uk") return "en"; // Stripe has no uk; UI locale remains in metadata
  return allowed.has(base) ? base : "auto";
}
