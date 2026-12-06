/**
 * Operational public checkout entry — prepare + optional guest Stripe session.
 * Session factory runs only when public checkout gate is open.
 */

import type { AppCommerceCatalog } from "@/lib/app-commerce/types";
import { resolvePublicCheckoutGate, type PublicCheckoutGate } from "./gates";
import { createGuestCommerceStripeCheckoutSession } from "./guest-stripe-session";
import {
  preparePublicCheckout,
  type PublicCheckoutClientRequest,
  type PublicCheckoutPrepareResult,
  type PublicCheckoutPreparedIntent,
} from "./prepare-public-checkout";
import { resolvePurchasableOffer } from "./purchasable-offers";
import type { PublicCheckoutErrorCode } from "./error-codes";

export type CreatePublicCheckoutSessionInput = {
  request: PublicCheckoutClientRequest;
  catalog: AppCommerceCatalog;
  origin: string;
  gate?: PublicCheckoutGate;
  env?: Record<string, string | undefined>;
  existingByIdempotency?: Readonly<Record<string, PublicCheckoutPreparedIntent>>;
  hasActiveEntitlementForProduct?: boolean;
  salesLinkCode?: string | null;
  /** Injected Stripe factory for tests. */
  createSession?: typeof createGuestCommerceStripeCheckoutSession;
};

export type CreatePublicCheckoutSessionResult =
  | Extract<PublicCheckoutPrepareResult, { ok: true; status: "redirect_free_registration" }>
  | Extract<PublicCheckoutPrepareResult, { ok: false }>
  | {
      ok: true;
      status: "session_prepared";
      checkoutUrl: string | null;
      sessionId?: string | null;
      intent: PublicCheckoutPreparedIntent;
      cancelHref: string;
      replayed: boolean;
      message: "checkout_session_created" | "checkout_gate_holds_session" | "stripe_demo_blocked";
    };

export async function createPublicCheckoutSession(
  input: CreatePublicCheckoutSessionInput
): Promise<CreatePublicCheckoutSessionResult> {
  const env = input.env ?? process.env;
  const gate = input.gate ?? resolvePublicCheckoutGate(env);

  const prepared = preparePublicCheckout(input.request, {
    catalog: input.catalog,
    gate,
    env,
    existingByIdempotency: input.existingByIdempotency,
    hasActiveEntitlementForProduct: input.hasActiveEntitlementForProduct,
  });

  if (!prepared.ok) return prepared;
  if (prepared.status === "redirect_free_registration") return prepared;

  // Gate closed path already returned above from prepare as ok:false.
  // If prepare somehow returned session_prepared while gate closed, pass through.
  if (!gate.publicCheckoutEnabled) {
    return {
      ok: true,
      status: "session_prepared",
      checkoutUrl: null,
      sessionId: null,
      intent: prepared.intent,
      cancelHref: prepared.cancelHref,
      replayed: prepared.replayed,
      message: "checkout_gate_holds_session",
    };
  }

  const vercelEnv = env.VERCEL_ENV ?? (env.NODE_ENV === "production" ? "production" : "unknown");
  const resolved = resolvePurchasableOffer({
    catalog: input.catalog,
    productFamily: input.request.productFamily,
    planKey: input.request.planKey,
    interval: input.request.interval,
    // Staging/TEST may bind an authorized TEST price_ distinct from the known LIVE id.
    enforceKnownLiveStripePriceId: vercelEnv === "production",
  });
  if (!resolved.ok) {
    return {
      ok: false,
      error:
        resolved.reason === "offer_missing_in_catalog" || resolved.reason === "stripe_price_unbound"
          ? "offer_not_purchasable"
          : resolved.reason === "not_published"
            ? "product_not_published"
            : "offer_not_purchasable",
      message: "No published purchasable Core offer for this selection.",
      cancelHref: prepared.cancelHref,
    };
  }

  const intent: PublicCheckoutPreparedIntent = {
    ...prepared.intent,
    offerId: resolved.price.offerId,
    productKey: resolved.product.productKey,
    currency: resolved.price.currency,
    amountMajor: resolved.price.amount,
    liveSessionCreationEnabled: true,
  };

  const successUrl =
    `${input.origin}/activate?purchaseRef=${encodeURIComponent(intent.purchaseRef)}` +
    `&checkout=success`;
  const cancelUrl = `${input.origin}${prepared.cancelHref.startsWith("/") ? prepared.cancelHref : `/${prepared.cancelHref}`}`;

  const factory = input.createSession ?? createGuestCommerceStripeCheckoutSession;
  const session = await factory({
    intent,
    product: resolved.product,
    price: resolved.price,
    successUrl,
    cancelUrl,
    customerEmail: input.request.emailHint,
    locale: input.request.locale,
    salesLinkCode: input.salesLinkCode,
    env,
  });

  if (!session.ok) {
    return {
      ok: false,
      error: session.error,
      message: session.message,
      cancelHref: prepared.cancelHref,
    };
  }

  if (session.demoMode) {
    return {
      ok: true,
      status: "session_prepared",
      checkoutUrl: null,
      sessionId: session.sessionId,
      intent,
      cancelHref: prepared.cancelHref,
      replayed: prepared.replayed,
      message: "stripe_demo_blocked",
    };
  }

  return {
    ok: true,
    status: "session_prepared",
    checkoutUrl: session.checkoutUrl,
    sessionId: session.sessionId,
    intent: { ...intent, liveSessionCreationEnabled: true },
    cancelHref: prepared.cancelHref,
    replayed: prepared.replayed,
    message: "checkout_session_created",
  };
}
