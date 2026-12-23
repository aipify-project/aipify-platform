/**
 * Operational Foundation V2 — Agent 1 F4 + F2 financial boundary fixtures.
 * CONTRACT / SANDBOX fixture only — not Production RUNTIME_EVIDENCE.
 */

import assert from "node:assert/strict";
import {
  admitBookingPaymentResult,
  prepareBookingCancelRefundIntent,
  prepareBookingPaymentRequest,
} from "./booking-payment-interface";
import {
  applyF4PurchaseEvent,
  applyF4RefundOrChargeback,
  emptyF4Ledger,
} from "./f4-purchase-financial-boundary";
import { assertAgent1MasterRegistryContract } from "./master-registry-orchestration";

// Reuse sealed M0 consumer — do not reimplement.
{
  const gate = assertAgent1MasterRegistryContract();
  assert.equal(gate.contractVersion, "1.1.0");
  assert.equal(gate.workerActivationInM0, false);
}

// ---------- F2 financial boundary (A1 owns payment; A5 owns reservation) ----------
{
  const free = prepareBookingPaymentRequest({
    tenantId: "tenant_a",
    reservationReference: "res_free_1",
    paymentRequired: false,
    expiresAtIso: "2099-01-01T00:00:00.000Z",
    idempotencyKey: "book_free_1",
    correlationId: "corr_f2",
  });
  assert.equal(free.ok, true);
  if (free.ok) {
    assert.equal(free.freeBypass, true);
    const store = new Map();
    const admitted = admitBookingPaymentResult({
      request: free.request,
      paymentVerified: false,
      priorByIdempotency: store,
    });
    assert.equal(admitted.ok, true);
    if (admitted.ok) {
      assert.equal(admitted.result.paymentVerified, true);
      assert.equal(admitted.result.providerPaymentRef, null);
      assert.equal(admitted.result.liveChargeExecuted, false);
    }
    const fakePaid = admitBookingPaymentResult({
      request: free.request,
      paymentVerified: true,
      providerPaymentRef: "pi_fake",
      priorByIdempotency: new Map(),
    });
    assert.equal(fakePaid.ok, false);
    if (!fakePaid.ok) assert.equal(fakePaid.reason, "free_cannot_fake_paid");
  }
}

{
  const paid = prepareBookingPaymentRequest({
    tenantId: "tenant_a",
    reservationReference: "res_paid_1",
    paymentRequired: true,
    amountMinor: 49900,
    currency: "nok",
    expiresAtIso: "2099-01-01T00:00:00.000Z",
    idempotencyKey: "book_paid_1",
    correlationId: "corr_f2b",
  });
  assert.equal(paid.ok, true);
  if (paid.ok) {
    const store = new Map();
    const denied = admitBookingPaymentResult({
      request: paid.request,
      paymentVerified: false,
      priorByIdempotency: store,
    });
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, "unverified_payment");

    const ok = admitBookingPaymentResult({
      request: paid.request,
      paymentVerified: true,
      providerPaymentRef: "pi_test_1",
      capturedAtIso: "2026-12-15T12:00:00.000Z",
      priorByIdempotency: store,
    });
    assert.equal(ok.ok, true);

    const replay = admitBookingPaymentResult({
      request: paid.request,
      paymentVerified: true,
      providerPaymentRef: "pi_test_1",
      priorByIdempotency: store,
    });
    assert.equal(replay.ok, true);

    const cancel = prepareBookingCancelRefundIntent({
      tenantId: "tenant_a",
      reservationReference: "res_paid_1",
      intent: "refund_verified",
      adjustmentIdempotencyKey: "adj_1",
      reason: "customer_cancelled",
    });
    assert.ok(!("ok" in cancel && cancel.ok === false));
  }
}

// ---------- F4 purchase financial boundary ----------
{
  let ledger = emptyF4Ledger();
  const base = {
    tenantId: "tenant_a",
    offerId: "sales_partner_commercial_starter_month_nok",
    productKey: "sales_partner_commercial",
    billingInterval: "month" as const,
    stripePriceId: "price_1UkRQzJYPkrdM68VBq58xn0d",
    economicPaymentKey: "pay_eco_1",
    paymentVerified: true,
    periodOrdinal: 1,
    idempotencyKey: "f4_evt_1",
    correlationId: "corr_f4",
    committedAtIso: "2026-12-15T12:00:00.000Z",
  };

  const unverified = applyF4PurchaseEvent(ledger, {
    ...base,
    paymentVerified: false,
  });
  assert.equal(unverified.ok, false);
  if (!unverified.ok) assert.equal(unverified.reason, "unverified_payment");

  const first = applyF4PurchaseEvent(ledger, base);
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.duplicate, false);
    assert.equal(first.ledger.entitlementsGranted.length, 1);
    assert.equal(first.ledger.invoiceIntents.length, 1);
    assert.equal(first.ledger.receiptIntents.length, 1);
    assert.equal(first.commissionAction.action, "register_pending");
    ledger = first.ledger;
  }

  const dup = applyF4PurchaseEvent(ledger, base);
  assert.equal(dup.ok, true);
  if (dup.ok) {
    assert.equal(dup.duplicate, true);
    assert.equal(dup.ledger.entitlementsGranted.length, 1);
    assert.equal(dup.ledger.commissionKeys.length, ledger.commissionKeys.length);
  }

  const period2 = applyF4PurchaseEvent(ledger, {
    ...base,
    economicPaymentKey: "pay_eco_2",
    periodOrdinal: 2,
    idempotencyKey: "f4_evt_2",
  });
  assert.equal(period2.ok, true);
  if (period2.ok) {
    assert.equal(period2.commissionAction.action, "accrue");
    ledger = period2.ledger;
  }

  const afterRefund = applyF4RefundOrChargeback(ledger, {
    economicPaymentKey: "pay_eco_2",
    kind: "refund",
    atIso: "2026-12-16T00:00:00.000Z",
    revokeAccess: true,
    tenantId: "tenant_a",
    productKey: "sales_partner_commercial",
  });
  assert.equal(afterRefund.adjustmentHistory.length, 1);
  assert.ok(afterRefund.entitlementsGranted.length >= 1);
  assert.equal(
    afterRefund.accessKeys.includes("access:tenant_a:sales_partner_commercial"),
    false,
  );
}

console.log("operational-foundation-v2.fixture.test.ts: ok (CONTRACT fixture; not Production RUNTIME)");
