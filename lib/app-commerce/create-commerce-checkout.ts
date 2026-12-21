import {
  classifyStripeApiFailure,
  isAppCommerceCheckoutEnabled,
  isCommercePurchaseOrganizationAllowed,
  isProductionStripeLiveSecret,
  isStripeSecretTestMode,
  redactStripeSecrets,
  resolveAppCommerceCheckoutGate,
} from "./checkout-policy";
import { resolveCheckoutQuantity } from "./checkout-cart-contract";
import { assertAgent1MasterRegistryContract } from "./master-registry-orchestration";
import { evaluateProductSubscriptionCheckoutGate } from "./product-subscription-gate";
import { findPublishedOffer } from "./published-catalog";
import { createCommerceStripeCheckoutSession } from "./stripe-commerce-session";
import { buildCheckoutFulfillmentMetadata } from "./checkout-fulfillment-metadata";
import {
  isProductionThreeProductPurchaseKey,
  resolveProductionThreeProductLiveBinding,
} from "./production-three-product-purchase";
import {
  retrieveStripePriceProof,
  retrieveStripeProductProof,
  SALES_PARTNER_STARTER_STRIPE_BINDING,
} from "./stripe-retrieve";
import { evaluateStripeLiveManifestPriceProof } from "./stripe-live-owner-price-manifest-v1";
import type { AppCommerceCatalog, CommerceCheckoutResult } from "./types";

export type CommerceCheckoutContext = {
  catalog: AppCommerceCatalog;
  offerId: string;
  customerId: string;
  organizationId: string;
  /** Authenticated payer. Stored as Stripe metadata for membership identity. */
  authUserId?: string | null;
  customerEmail?: string | null;
  successUrl: string;
  cancelUrl: string;
  /** Optional CSP attribution already verified server-side. */
  csp?: {
    productKey?: string;
    periodOrdinal?: number;
    billingInterval?: "monthly" | "annual";
  } | null;
  env?: Record<string, string | undefined>;
  /**
   * @deprecated Global any-active-subscription flag must NOT block cross-product
   * checkout. Ignored by createAppCommerceCheckout — kept for call-site compat.
   */
  hasActivePaidSubscription?: boolean;
  /** Server-resolved paid Sales Partner commercial license — same-product duplicate only. */
  hasActiveCommercialSalesPartnerLicense?: boolean;
  /** Active billable catalog product keys on this org (excludes internal non-billable). */
  activeBillableProductKeys?: readonly string[];
  /** Optional quantity for authorized capacity add-ons; ignored (forced to 1) otherwise. */
  quantity?: number;
};

export async function createAppCommerceCheckout(
  input: CommerceCheckoutContext
): Promise<CommerceCheckoutResult> {
  // PKG-M0: assert sealed Master Registry contract; never activates robots/workers.
  assertAgent1MasterRegistryContract();
  const env = input.env ?? process.env;
  const gate = resolveAppCommerceCheckoutGate(env);
  if (!gate.checkoutEnabled || !isAppCommerceCheckoutEnabled(env)) {
    return {
      ok: false,
      error: "checkout_closed",
      message: "Purchase is not open in this environment.",
    };
  }

  if (!input.customerId || !input.organizationId) {
    return {
      ok: false,
      error: "tenant_unresolved",
      message: "Organization could not be resolved for checkout.",
    };
  }

  const matched = findPublishedOffer(input.catalog, input.offerId);
  if (!matched) {
    return {
      ok: false,
      error: "offer_not_found",
      message: "Published offer was not found.",
    };
  }
  if (!matched.product.purchasable || matched.product.publicationStatus !== "published") {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "This offer is not available for purchase.",
    };
  }
  // One-time offers (e.g. Design Pack) stay display-only until a separate checkout YES.
  if (matched.price.interval === "one_time") {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "One-time purchase is not open yet.",
    };
  }

  // Product-scoped duplicate only — never block a different eligible product.
  const productGate = evaluateProductSubscriptionCheckoutGate({
    productKey: matched.product.productKey,
    hasActiveCommercialSalesPartnerLicense: input.hasActiveCommercialSalesPartnerLicense,
    activeBillableProductKeys: input.activeBillableProductKeys,
  });
  if (!productGate.ok) {
    return {
      ok: false,
      error: productGate.error,
      message: productGate.message,
    };
  }
  if (!matched.price.stripePriceId || !matched.price.stripePriceId.startsWith("price_")) {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "Published offer is missing an authorized Stripe price.",
    };
  }

  if (gate.environment === "production") {
    if (!isCommercePurchaseOrganizationAllowed(input.organizationId, env)) {
      return {
        ok: false,
        error: "purchase_not_authorized",
        message: "Purchase is limited to one owner-authorized customer organization.",
      };
    }
    if (!isProductionThreeProductPurchaseKey(matched.product.productKey)) {
      return {
        ok: false,
        error: "offer_not_purchasable",
        message: "This product is not open for Production purchase.",
      };
    }
  }

  const secret = env.STRIPE_SECRET_KEY;
  if (gate.environment === "production") {
    if (!isProductionStripeLiveSecret(secret)) {
      return {
        ok: false,
        error: "stripe_live_required",
        message: "Production purchase requires Stripe LIVE credentials.",
      };
    }
    const live = resolveProductionThreeProductLiveBinding({
      productKey: matched.product.productKey,
      stripePriceId: matched.price.stripePriceId,
      amountMajor: matched.price.amount,
      currency: matched.price.currency,
      interval: matched.price.interval,
    });
    if (
      !live?.stripePriceId ||
      matched.price.stripePriceId === SALES_PARTNER_STARTER_STRIPE_BINDING.stripePriceId
    ) {
      return {
        ok: false,
        error: "stripe_live_proof_failed",
        message: "Published offer is not an authorized LIVE three-product price.",
      };
    }
    const priceProof = await retrieveStripePriceProof({
      priceId: matched.price.stripePriceId,
      secret,
      mode: "live",
    });
    if (!priceProof.ok) {
      if (priceProof.reason === "permission_denied") {
        return {
          ok: false,
          error: "stripe_permission_denied",
          message: priceProof.missingPermission
            ? `Stripe restricted key is missing permission ${priceProof.missingPermission} for GET /v1/prices/:id.`
            : "Stripe restricted key is missing permission for GET /v1/prices/:id.",
        };
      }
      return {
        ok: false,
        error: "stripe_live_proof_failed",
        message: "Production Stripe price retrieve failed.",
      };
    }
    const productId = priceProof.price.productId;
    if (!productId) {
      return {
        ok: false,
        error: "stripe_live_proof_failed",
        message: "Production Stripe price is missing a product binding.",
      };
    }
    const productProof = await retrieveStripeProductProof({
      productId,
      secret,
      mode: "live",
    });
    if (!productProof.ok) {
      if (productProof.reason === "permission_denied") {
        return {
          ok: false,
          error: "stripe_permission_denied",
          message: productProof.missingPermission
            ? `Stripe restricted key is missing permission ${productProof.missingPermission} for GET /v1/products/:id.`
            : "Stripe restricted key is missing permission for GET /v1/products/:id.",
        };
      }
      return {
        ok: false,
        error: "stripe_live_proof_failed",
        message: "Production Stripe product retrieve failed.",
      };
    }
    const evaluation = evaluateStripeLiveManifestPriceProof({
      row: live,
      price: priceProof.price,
      product: productProof.product,
    });
    if (
      !evaluation.ok ||
      !productProof.product.livemode ||
      !productProof.product.active ||
      priceProof.price.productId !== productProof.product.id
    ) {
      return {
        ok: false,
        error: "stripe_live_proof_failed",
        message: "Production Stripe catalog proof failed.",
      };
    }
  } else if (!secret || !isStripeSecretTestMode(secret)) {
    return {
      ok: true,
      demoMode: true,
      sessionId: `commerce_test_blocked_${Date.now()}`,
      offerId: matched.price.offerId,
      reason: "stripe_test_credentials_missing",
    };
  }

  const quantity = resolveCheckoutQuantity(matched.product.productKey, input.quantity);

  try {
    const session = await createCommerceStripeCheckoutSession({
      priceId: matched.price.stripePriceId,
      customerEmail: input.customerEmail ?? undefined,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      trialDays: matched.price.trialDays,
      quantity,
      metadata: {
        aipify_customer_id: input.customerId,
        customer_id: input.customerId,
        aipify_auth_user_id: input.authUserId ?? "",
        aipify_org_id: input.organizationId,
        csp_customer_org_id: input.organizationId,
        commerce_offer_id: matched.price.offerId,
        stripe_price_id: matched.price.stripePriceId,
        product_key: matched.product.productKey,
        csp_product_key: input.csp?.productKey ?? matched.product.productKey,
        plan_key: matched.product.productKey,
        billing_interval: matched.price.interval === "year" ? "annual" : "monthly",
        csp_billing_interval: matched.price.interval === "year" ? "annual" : "monthly",
        csp_period_ordinal: String(input.csp?.periodOrdinal ?? 1),
        currency: matched.price.currency,
        amount: String(matched.price.amount),
        market: matched.price.market,
        quantity: String(quantity),
        ...buildCheckoutFulfillmentMetadata({
          productKey: matched.product.productKey,
          offerId: matched.price.offerId,
          variantKey: matched.price.variantKey,
        }),
      },
      idempotencyKey: `commerce:${input.organizationId}:${matched.price.offerId}:q${quantity}`,
    });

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
      sessionId: session.sessionId,
      offerId: matched.price.offerId,
      productKey: matched.product.productKey,
      interval: matched.price.interval,
      currency: matched.price.currency,
      amount: matched.price.amount,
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
          ? `Stripe restricted key is missing permission ${classified.missingPermission} for POST /v1/checkout/sessions.`
          : "Stripe restricted key is missing permission for POST /v1/checkout/sessions.",
      };
    }
    return {
      ok: false,
      error: "stripe_error",
      message: redactStripeSecrets(raw),
    };
  }
}
