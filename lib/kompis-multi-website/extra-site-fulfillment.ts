/**
 * Extra-site purchase fulfillment contract (V25).
 * Checkout remains OFF until YES_V25_EXTRA_SITE_CHECKOUT + Stripe price bind.
 * After verified payment only: idempotent capacity expansion via Core RPC.
 */

import {
  EXTRA_SITE_PURCHASE_STATUS,
  computeExtraSiteUnitMajorFromOrdinaryMonthly,
  resolveExtraSiteQuotePreviewFromCatalog,
} from "./extra-site-quote-contract";
import { decideDomainCapacityExpansion } from "@/lib/domain-license/purchase-gate";

export const EXTRA_SITE_CHECKOUT_ACTIVATED = false as const;

export type ExtraSiteCheckoutPrepareResult =
  | {
      ok: true;
      purchaseEnabled: false;
      previewOnly: true;
      ordinaryMonthlyMajor: number;
      unitPriceMajor: number;
      currency: string;
      quantity: number;
      stripePriceId: null;
      blockedReason: "checkout_off" | "stripe_price_unmapped";
    }
  | {
      ok: false;
      purchaseEnabled: false;
      reason: string;
    };

export function prepareExtraSiteCheckout(input: {
  organizationId: string;
  quantity: number;
}): ExtraSiteCheckoutPrepareResult {
  if (!input.organizationId.trim()) {
    return { ok: false, purchaseEnabled: false, reason: "organization_required" };
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    return { ok: false, purchaseEnabled: false, reason: "quantity_invalid" };
  }
  if (!EXTRA_SITE_CHECKOUT_ACTIVATED || !EXTRA_SITE_PURCHASE_STATUS.purchaseEnabled) {
    const preview = resolveExtraSiteQuotePreviewFromCatalog();
    if (!preview.ok) {
      return { ok: false, purchaseEnabled: false, reason: preview.reason };
    }
    return {
      ok: true,
      purchaseEnabled: false,
      previewOnly: true,
      ordinaryMonthlyMajor: preview.ordinaryMonthlyMajor,
      unitPriceMajor: preview.extraSiteUnitMajor,
      currency: preview.currency,
      quantity: input.quantity,
      stripePriceId: null,
      blockedReason: "checkout_off",
    };
  }
  return { ok: false, purchaseEnabled: false, reason: "unexpected_checkout_flag" };
}

export type ExtraSiteFulfillmentInput = {
  organizationId: string;
  quantity: number;
  paymentRef: string;
  stripeEventId?: string | null;
  stripeInvoiceId?: string | null;
  idempotencyKey: string;
  ordinaryMonthlyMajorAtQuote: number;
  chargedUnitMajor: number;
  currency: string;
};

export type ExtraSiteFulfillmentDecision =
  | {
      ok: true;
      expandCapacity: true;
      quantity: number;
      coreRpc: "fulfill_domain_license_purchase_from_verified_payment";
    }
  | {
      ok: false;
      expandCapacity: false;
      reason:
        | "checkout_off"
        | "payment_proof_required"
        | "amount_mismatch"
        | "quantity_invalid"
        | "organization_required"
        | "idempotency_required";
    };

/**
 * Pure decision — never expands capacity here. Caller invokes Core RPC only when ok.
 * Amount must match 50% of the ordinary monthly used at quote time (no client trust).
 */
export function decideExtraSiteFulfillment(
  input: ExtraSiteFulfillmentInput,
): ExtraSiteFulfillmentDecision {
  if (!EXTRA_SITE_CHECKOUT_ACTIVATED) {
    return { ok: false, expandCapacity: false, reason: "checkout_off" };
  }
  if (!input.organizationId.trim()) {
    return { ok: false, expandCapacity: false, reason: "organization_required" };
  }
  if (!input.idempotencyKey.trim()) {
    return { ok: false, expandCapacity: false, reason: "idempotency_required" };
  }
  const expected = computeExtraSiteUnitMajorFromOrdinaryMonthly(input.ordinaryMonthlyMajorAtQuote);
  if (expected == null || input.chargedUnitMajor !== expected) {
    return { ok: false, expandCapacity: false, reason: "amount_mismatch" };
  }
  const gate = decideDomainCapacityExpansion({
    organizationId: input.organizationId,
    quantity: input.quantity,
    source: "verified_payment_fulfillment",
    paymentRef: input.paymentRef,
    stripeEventId: input.stripeEventId,
    stripeInvoiceId: input.stripeInvoiceId,
    idempotencyKey: input.idempotencyKey,
  });
  if (!gate.ok) {
    return { ok: false, expandCapacity: false, reason: "payment_proof_required" };
  }
  return {
    ok: true,
    expandCapacity: true,
    quantity: input.quantity,
    coreRpc: "fulfill_domain_license_purchase_from_verified_payment",
  };
}
