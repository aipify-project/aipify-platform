/**
 * Server-side public checkout prepare — no APP login required for the request shape.
 * Client never supplies Stripe price IDs, amounts, tenants, or discounts as truth.
 * Live Stripe session creation stays behind public + APP commerce gates.
 */

import { createHash, randomBytes } from "node:crypto";
import type { AppCommerceCatalog, PublishedCommercePrice, PublishedCommerceProduct } from "@/lib/app-commerce/types";
import { findPublishedOffer } from "@/lib/app-commerce/published-catalog";
import { resolvePublicCheckoutGate, type PublicCheckoutGate } from "./gates";
import type { PublicCheckoutErrorCode } from "./error-codes";
import {
  buildCancelReturnHref,
  buildFreeRegistrationHref,
  getPackageDisplayReference,
  type GlobalCheckoutBillingInterval,
  type GlobalCheckoutProductFamily,
} from "./package-matrix";

export type PublicCheckoutClientRequest = {
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  locale?: string;
  /** Opaque client idempotency (≥16 chars). */
  idempotencyKey: string;
  /** Optional contact hint for Stripe — never creates a tenant. */
  emailHint?: string | null;
  /** Path only — must start with / and stay on Aipify hosts (validated by caller). */
  cancelPath?: string;
  /** Forbidden if present — always rejected. */
  clientClaimedAmount?: unknown;
  clientClaimedStripePriceId?: unknown;
  clientClaimedTenantId?: unknown;
  clientClaimedOfferId?: unknown;
};

export type PublicCheckoutPrepareContext = {
  catalog: AppCommerceCatalog;
  gate?: PublicCheckoutGate;
  env?: Record<string, string | undefined>;
  now?: Date;
  /** Existing intents by idempotency key (server store). */
  existingByIdempotency?: Readonly<Record<string, PublicCheckoutPreparedIntent>>;
  /**
   * When true, an authenticated APP buyer already has this product entitled —
   * public path must not create a parallel paid license.
   */
  hasActiveEntitlementForProduct?: boolean;
};

export type PublicCheckoutPreparedIntent = {
  purchaseRef: string;
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  offerId: string | null;
  productKey: string | null;
  currency: string | null;
  amountMajor: number | null;
  requestFingerprint: string;
  idempotencyKey: string;
  createdAt: string;
  expiresAt: string;
  paymentConfirmed: false;
  liveSessionCreationEnabled: false;
};

export type PublicCheckoutPrepareResult =
  | {
      ok: true;
      status: "redirect_free_registration";
      href: string;
      purchaseRef: string;
      productFamily: GlobalCheckoutProductFamily;
      planKey: string;
      requiresCard: false;
    }
  | {
      ok: true;
      status: "session_prepared";
      /** Always false until owner opens gates + Stripe session factory is invoked by a separate YES path. */
      checkoutUrl: null;
      intent: PublicCheckoutPreparedIntent;
      cancelHref: string;
      replayed: boolean;
      message: "checkout_gate_holds_session";
    }
  | {
      ok: false;
      error: PublicCheckoutErrorCode;
      message: string;
      cancelHref?: string;
    };

const INTENT_TTL_MS = 60 * 60 * 1000;

function fingerprint(req: PublicCheckoutClientRequest): string {
  const canonical = [
    req.productFamily,
    req.planKey,
    req.interval,
    (req.locale ?? "").toLowerCase(),
    (req.cancelPath ?? "").trim(),
  ].join("|");
  return createHash("sha256").update(canonical).digest("hex").slice(0, 24);
}

function newPurchaseRef(): string {
  return `pcr_${randomBytes(18).toString("hex")}`;
}

function rejectClientOverrides(
  req: PublicCheckoutClientRequest
): PublicCheckoutErrorCode | null {
  if (req.clientClaimedAmount != null) return "client_amount_rejected";
  if (req.clientClaimedStripePriceId != null) return "client_price_id_rejected";
  if (req.clientClaimedTenantId != null) return "client_tenant_rejected";
  if (req.clientClaimedOfferId != null) return "client_price_rejected";
  return null;
}

function resolvePublishedMatch(
  catalog: AppCommerceCatalog,
  productFamily: GlobalCheckoutProductFamily,
  planKey: string,
  interval: GlobalCheckoutBillingInterval
): { product: PublishedCommerceProduct; price: PublishedCommercePrice } | null {
  // Prefer explicit offerId known for LIVE Starter; otherwise match productKey + variant + interval.
  const productKey =
    productFamily === "kompis_web" ? "kompis_web" : "sales_partner_commercial";

  for (const product of catalog.products) {
    if (product.productKey !== productKey) continue;
    if (product.publicationStatus !== "published") continue;
    for (const price of product.prices) {
      if (price.interval !== interval) continue;
      const variant = (price.variantKey ?? "").toLowerCase();
      const offer = price.offerId.toLowerCase();
      const plan = planKey.toLowerCase();
      if (
        variant === plan ||
        offer.includes(plan) ||
        (plan === "starter" && offer.includes("starter")) ||
        (plan === "standard" && (variant === "standard" || offer.includes("standard"))) ||
        (plan === "pro" && (variant === "pro" || offer.includes("pro")))
      ) {
        return { product, price };
      }
    }
  }

  // Fallback: known LIVE offer id for SP starter month
  if (productFamily === "sales_partner_commercial" && planKey === "starter" && interval === "month") {
    const pkg = getPackageDisplayReference(productFamily, planKey);
    if (pkg?.knownLiveStripeOfferId) {
      const matched = findPublishedOffer(catalog, pkg.knownLiveStripeOfferId);
      if (matched) return matched;
    }
  }

  return null;
}

export function preparePublicCheckout(
  req: PublicCheckoutClientRequest,
  ctx: PublicCheckoutPrepareContext
): PublicCheckoutPrepareResult {
  const override = rejectClientOverrides(req);
  if (override) {
    return { ok: false, error: override, message: "Client must not supply payment authority fields." };
  }

  const idem =
    typeof req.idempotencyKey === "string" ? req.idempotencyKey.trim() : "";
  if (idem.length < 16) {
    return { ok: false, error: "idempotency_key_required", message: "Idempotency key is required." };
  }

  if (req.interval !== "month" && req.interval !== "year") {
    return { ok: false, error: "interval_invalid", message: "Billing interval is invalid." };
  }

  const pkg = getPackageDisplayReference(req.productFamily, req.planKey);
  if (!pkg) {
    return { ok: false, error: "offer_not_found", message: "Unknown product or plan." };
  }

  const cancelBase =
    typeof req.cancelPath === "string" && req.cancelPath.startsWith("/") && !req.cancelPath.startsWith("//")
      ? req.cancelPath.split("?")[0]!
      : req.productFamily === "kompis_web"
        ? "/start"
        : "/pricing";
  const cancelHref = buildCancelReturnHref({
    productFamily: req.productFamily,
    planKey: req.planKey,
    interval: req.interval,
    basePath: cancelBase,
  });

  // Free plan — never open Stripe.
  if (!pkg.requiresCard || pkg.checkoutChannel === "free_registration") {
    return {
      ok: true,
      status: "redirect_free_registration",
      href: buildFreeRegistrationHref({
        productFamily: req.productFamily,
        planKey: req.planKey,
        locale: req.locale,
      }),
      purchaseRef: newPurchaseRef(),
      productFamily: req.productFamily,
      planKey: req.planKey,
      requiresCard: false,
    };
  }

  const gate = ctx.gate ?? resolvePublicCheckoutGate(ctx.env ?? process.env);
  if (!gate.publicCheckoutEnabled) {
    return {
      ok: false,
      error: "checkout_closed",
      message: "Public checkout is not open yet.",
      cancelHref,
    };
  }

  if (ctx.hasActiveEntitlementForProduct) {
    return {
      ok: false,
      error: "active_entitlement_exists",
      message: "An active license already exists for this product.",
      cancelHref,
    };
  }

  const fp = fingerprint(req);
  const prior = ctx.existingByIdempotency?.[idem];
  if (prior) {
    if (prior.requestFingerprint !== fp) {
      return {
        ok: false,
        error: "idempotency_key_conflict",
        message: "Idempotency key was reused with a different selection.",
        cancelHref,
      };
    }
    return {
      ok: true,
      status: "session_prepared",
      checkoutUrl: null,
      intent: prior,
      cancelHref,
      replayed: true,
      message: "checkout_gate_holds_session",
    };
  }

  const matched = resolvePublishedMatch(
    ctx.catalog,
    req.productFamily,
    req.planKey,
    req.interval
  );

  if (!matched) {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "No published purchasable offer for this selection.",
      cancelHref,
    };
  }

  if (!matched.product.purchasable || matched.product.publicationStatus !== "published") {
    return {
      ok: false,
      error: "product_not_published",
      message: "Product is not published for purchase.",
      cancelHref,
    };
  }

  if (!matched.price.stripePriceId || !matched.price.stripePriceId.startsWith("price_")) {
    return {
      ok: false,
      error: "offer_not_purchasable",
      message: "Published offer is missing an authorized Stripe price.",
      cancelHref,
    };
  }

  const now = ctx.now ?? new Date();
  const intent: PublicCheckoutPreparedIntent = {
    purchaseRef: newPurchaseRef(),
    productFamily: req.productFamily,
    planKey: req.planKey,
    interval: req.interval,
    offerId: matched.price.offerId,
    productKey: matched.product.productKey,
    currency: matched.price.currency,
    amountMajor: matched.price.amount,
    requestFingerprint: fp,
    idempotencyKey: idem,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + INTENT_TTL_MS).toISOString(),
    paymentConfirmed: false,
    liveSessionCreationEnabled: false,
  };

  // Gate is open in this branch, but live Stripe session creation for public
  // guests remains disabled until a separate owner YES wires session factory.
  // Returning prepared intent without URL keeps fail-closed honesty.
  return {
    ok: true,
    status: "session_prepared",
    checkoutUrl: null,
    intent,
    cancelHref,
    replayed: false,
    message: "checkout_gate_holds_session",
  };
}
