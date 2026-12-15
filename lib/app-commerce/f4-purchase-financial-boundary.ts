/**
 * Agent 1 — F4 purchase financial boundary (Operational Foundation V2).
 * Fixture / contract layer only — no live charge, no SQL, no Stripe writes.
 *
 * Flow: purchase → verified payment → entitlement → invoice/receipt intent →
 * access → eligible commission; duplicate/refund handling.
 */

import { qualifyFixedCommission } from "@/lib/product-catalog/commission-rules";
import {
  prepareCommercialJourneyEvent,
  type CommercialJourneyEventEnvelope,
} from "./commercial-journey-events";

export const F4_PURCHASE_BOUNDARY_CONTRACT_ID =
  "agent1.f4_purchase_financial_boundary.v1" as const;

export type F4PurchaseEvent = {
  tenantId: string;
  offerId: string;
  productKey: string;
  billingInterval: "month" | "year" | "one_time";
  stripePriceId: string;
  /** Stable economic key across webhook retries. */
  economicPaymentKey: string;
  paymentVerified: boolean;
  periodOrdinal: number;
  idempotencyKey: string;
  correlationId: string;
  committedAtIso: string;
};

export type F4LedgerSnapshot = {
  entitlementsGranted: string[];
  commissionKeys: string[];
  invoiceIntents: string[];
  receiptIntents: string[];
  accessKeys: string[];
  /** Append-only refund/chargeback history — never deleted. */
  adjustmentHistory: Array<{
    economicPaymentKey: string;
    kind: "refund" | "chargeback";
    atIso: string;
    accessRevoked: boolean;
  }>;
};

export function emptyF4Ledger(): F4LedgerSnapshot {
  return {
    entitlementsGranted: [],
    commissionKeys: [],
    invoiceIntents: [],
    receiptIntents: [],
    accessKeys: [],
    adjustmentHistory: [],
  };
}

export type F4ApplyResult =
  | {
      ok: true;
      duplicate: boolean;
      ledger: F4LedgerSnapshot;
      journey: CommercialJourneyEventEnvelope | null;
      commissionAction: ReturnType<typeof qualifyFixedCommission>;
    }
  | {
      ok: false;
      reason:
        | "unverified_payment"
        | "invalid_tenant"
        | "invalid_price"
        | "invalid_offer";
      ledger: F4LedgerSnapshot;
    };

function entitlementKey(e: F4PurchaseEvent): string {
  return `ent:${e.tenantId}:${e.offerId}:${e.economicPaymentKey}`;
}

function commissionKey(e: F4PurchaseEvent): string {
  return `comm:${e.tenantId}:${e.offerId}:${e.economicPaymentKey}:${e.periodOrdinal}`;
}

function invoiceIntentKey(e: F4PurchaseEvent): string {
  return `inv_intent:${e.economicPaymentKey}`;
}

function receiptIntentKey(e: F4PurchaseEvent): string {
  return `rcpt_intent:${e.economicPaymentKey}`;
}

function accessKey(e: F4PurchaseEvent): string {
  return `access:${e.tenantId}:${e.productKey}`;
}

/**
 * Apply one verified purchase event into an in-memory ledger fixture.
 * Duplicate economicPaymentKey does not duplicate entitlement or commission.
 */
export function applyF4PurchaseEvent(
  ledger: F4LedgerSnapshot,
  event: F4PurchaseEvent,
): F4ApplyResult {
  if (!event.tenantId.trim()) {
    return { ok: false, reason: "invalid_tenant", ledger };
  }
  if (!event.offerId.trim() || !event.productKey.trim()) {
    return { ok: false, reason: "invalid_offer", ledger };
  }
  if (!event.stripePriceId.startsWith("price_")) {
    return { ok: false, reason: "invalid_price", ledger };
  }
  if (!event.paymentVerified) {
    return { ok: false, reason: "unverified_payment", ledger };
  }

  const next: F4LedgerSnapshot = {
    entitlementsGranted: [...ledger.entitlementsGranted],
    commissionKeys: [...ledger.commissionKeys],
    invoiceIntents: [...ledger.invoiceIntents],
    receiptIntents: [...ledger.receiptIntents],
    accessKeys: [...ledger.accessKeys],
    adjustmentHistory: [...ledger.adjustmentHistory],
  };

  const eKey = entitlementKey(event);
  const duplicate = next.entitlementsGranted.includes(eKey);
  if (!duplicate) {
    next.entitlementsGranted.push(eKey);
    next.invoiceIntents.push(invoiceIntentKey(event));
    next.receiptIntents.push(receiptIntentKey(event));
    const aKey = accessKey(event);
    if (!next.accessKeys.includes(aKey)) next.accessKeys.push(aKey);
  }

  const commissionEvent =
    event.billingInterval === "month" && event.periodOrdinal >= 2
      ? ("second_confirmed_paid_period" as const)
      : ("first_confirmed_payment" as const);

  const commissionAction = qualifyFixedCommission({
    interval: event.billingInterval,
    event: commissionEvent,
    paymentCaptured: true,
  });

  const cKey = commissionKey(event);
  if (
    !duplicate &&
    (commissionAction.action === "accrue" ||
      commissionAction.action === "register_pending") &&
    !next.commissionKeys.includes(cKey)
  ) {
    next.commissionKeys.push(cKey);
  }

  const journeyGate = prepareCommercialJourneyEvent({
    eventKind: "purchase_confirmed",
    idempotencyKey: event.idempotencyKey,
    tenantId: event.tenantId,
    productKey: event.productKey,
    correlationId: event.correlationId,
    committedAtIso: event.committedAtIso,
    paymentVerified: true,
  });

  return {
    ok: true,
    duplicate,
    ledger: next,
    journey: journeyGate.ok ? journeyGate.envelope : null,
    commissionAction,
  };
}

/**
 * Append refund/chargeback — never deletes entitlement history rows;
 * may mark access revoked on the adjustment record.
 */
export function applyF4RefundOrChargeback(
  ledger: F4LedgerSnapshot,
  input: {
    economicPaymentKey: string;
    kind: "refund" | "chargeback";
    atIso: string;
    revokeAccess: boolean;
    tenantId: string;
    productKey: string;
  },
): F4LedgerSnapshot {
  const next: F4LedgerSnapshot = {
    entitlementsGranted: [...ledger.entitlementsGranted],
    commissionKeys: [...ledger.commissionKeys],
    invoiceIntents: [...ledger.invoiceIntents],
    receiptIntents: [...ledger.receiptIntents],
    accessKeys: [...ledger.accessKeys],
    adjustmentHistory: [
      ...ledger.adjustmentHistory,
      {
        economicPaymentKey: input.economicPaymentKey,
        kind: input.kind,
        atIso: input.atIso,
        accessRevoked: input.revokeAccess,
      },
    ],
  };
  if (input.revokeAccess) {
    const aKey = `access:${input.tenantId}:${input.productKey}`;
    next.accessKeys = next.accessKeys.filter((k) => k !== aKey);
  }
  return next;
}
