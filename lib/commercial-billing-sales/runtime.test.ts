/**
 * V4 isolated payment runtime — coherent fixture flow + fail-closed targets.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCommercialRuntimeAllowed,
  buildCommercialRuntimeReadiness,
  COMMERCIAL_RUNTIME_MASTER,
  runIsolatedPaymentRuntime,
} from "./runtime";
import {
  APPROVED_SELLER,
  billingCtx,
  checkoutContext,
  FAKE_WEBHOOK_SECRET,
  invoiceEvent,
  MONTHLY_GROSS,
  NOW,
  NOW_EPOCH,
  P1_END,
  P1_START,
  P2_END,
  P2_START,
  refundEvent,
  request,
  salesLink,
  SALES_CODE,
  subscriptionEvent,
  T_A,
  variant,
} from "./test-fixtures";
import { LIVE_CHECKOUT_ADAPTER_DISABLED } from "./checkout";
import { evaluateActivation } from "./activation-gates";

test("runtime master switches stay closed", () => {
  assert.equal(COMMERCIAL_RUNTIME_MASTER.liveStripeWrites, false);
  assert.equal(COMMERCIAL_RUNTIME_MASTER.liveCheckout, false);
  assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);
  assert.equal(COMMERCIAL_RUNTIME_MASTER.mode, "isolated_fixture_only");
});

test("runtime target gate: production and stripe_test_mode fail closed", () => {
  const prod = assertCommercialRuntimeAllowed("production");
  assert.equal(prod?.ok, false);
  assert.equal(prod && !prod.ok && prod.blocker, "production_target_forbidden");
  const testMode = assertCommercialRuntimeAllowed("stripe_test_mode");
  assert.equal(testMode?.ok, false);
  assert.equal(testMode && !testMode.ok && testMode.blocker, "stripe_test_mode_not_authorized");
  assert.equal(assertCommercialRuntimeAllowed("isolated_fixture"), null);
});

test("runtime: isolated fixture chain product → paid → receipt → commission → analytics", async () => {
  const req = request({ salesLinkCode: SALES_CODE, idempotencyKey: "rt-1" });
  const ctx = checkoutContext({ salesLink: salesLink(), seller: APPROVED_SELLER });
  // Intent is prepared inside runtime after mapping; build a temporary intent-shaped event after run.
  // First call prepare via a dry run of the same inputs by letting runtime create the intent, then
  // we need events that reference that intent — so use a two-pass: prepare via runtime with empty
  // events to get intent, then re-run with events. Simpler: craft events after first prepare using
  // the returned intent from a prepare-only path. Runtime always needs events for paid path.
  // Approach: call runtime with events built from a pre-prepared intent that matches mapping.
  const { prepareCheckoutIntent } = await import("./checkout");
  const { mapVariantsOffline } = await import("./runtime");
  const mapped = await mapVariantsOffline([variant()]);
  const prepared = prepareCheckoutIntent(req, { ...ctx, mapping: (await import("./stripe-mapping")).buildPriceMappingIndex(mapped.mappings) });
  assert.equal(prepared.ok, true);
  if (!prepared.ok) return;
  const intent = prepared.intent;

  const month1 = invoiceEvent({
    eventId: "evt_rt_1",
    intent,
    invoiceId: "in_rt_1",
    reason: "subscription_create",
    start: P1_START,
    end: P1_END,
  });
  const month2 = invoiceEvent({
    eventId: "evt_rt_2",
    intent,
    invoiceId: "in_rt_2",
    reason: "subscription_cycle",
    start: P2_START,
    end: P2_END,
  });

  const result = await runIsolatedPaymentRuntime({
    target: "isolated_fixture",
    variants: [variant()],
    request: req,
    checkoutContext: ctx,
    billingContext: billingCtx(),
    providerEvents: [month1, month2],
    webhookSecret: FAKE_WEBHOOK_SECRET,
    nowSeconds: NOW_EPOCH,
    analyticsConsentGranted: true,
    receiptPaymentId: "in_rt_1",
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.purchaseCtaAllowed, false);
  assert.equal(result.checkoutLive, false);
  assert.equal(result.stripeLive, false);
  assert.equal(result.checkoutDto.purchaseCtaAllowed, false);
  assert.equal(result.entitlement.mayOperate, true);
  assert.equal(result.entitlement.state, "active");
  assert.equal(result.receipt.available, true);
  if (result.receipt.available) {
    assert.equal(result.receipt.receipt.amountMinor, MONTHLY_GROSS);
    assert.equal(result.receipt.receipt.currency, "NOK");
  }
  assert.equal(result.productDetail.purchaseCtaAllowed, false);
  assert.equal(Object.values(result.state.commission.sales).length, 1);
  assert.equal(Object.values(result.state.commission.sales)[0].status, "earned");
  assert.equal(result.analytics.ok, true);
  assert.ok(result.sessionId.startsWith("cs_fixture_"));
  assert.deepEqual(await LIVE_CHECKOUT_ADAPTER_DISABLED.createSession(result.intent), {
    ok: false,
    reason: "live_checkout_disabled",
  });
});

test("runtime: refund reverses access and commission inside the same driver", async () => {
  const req = request({ salesLinkCode: SALES_CODE, idempotencyKey: "rt-refund" });
  const ctx = checkoutContext({ salesLink: salesLink(), seller: APPROVED_SELLER });
  const { prepareCheckoutIntent } = await import("./checkout");
  const { mapVariantsOffline } = await import("./runtime");
  const { buildPriceMappingIndex } = await import("./stripe-mapping");
  const mapped = await mapVariantsOffline([variant()]);
  const prepared = prepareCheckoutIntent(req, { ...ctx, mapping: buildPriceMappingIndex(mapped.mappings) });
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  const paid = invoiceEvent({
    eventId: "evt_rf_1",
    intent,
    invoiceId: "in_rf_1",
    reason: "subscription_create",
    start: P1_START,
    end: P1_END,
  });
  const refund = refundEvent({ eventId: "evt_rf_r", invoiceId: "in_rf_1", amount: MONTHLY_GROSS, refunded: MONTHLY_GROSS });

  const result = await runIsolatedPaymentRuntime({
    target: "isolated_fixture",
    variants: [variant()],
    request: req,
    checkoutContext: ctx,
    billingContext: billingCtx(),
    providerEvents: [paid, refund],
    webhookSecret: FAKE_WEBHOOK_SECRET,
    nowSeconds: NOW_EPOCH,
    analyticsConsentGranted: true,
    receiptPaymentId: "in_rf_1",
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.entitlement.mayOperate, false);
  assert.equal(Object.values(result.state.commission.sales)[0]?.status, "reversed");
  assert.equal(result.receipt.available && result.receipt.receipt.status, "refunded");
  assert.equal(result.analytics.ok, false);
});

test("runtime: cancel_scheduled keeps operate until period end; deleted closes", async () => {
  const req = request({ idempotencyKey: "rt-cancel" });
  const ctx = checkoutContext();
  const { prepareCheckoutIntent } = await import("./checkout");
  const { mapVariantsOffline } = await import("./runtime");
  const { buildPriceMappingIndex } = await import("./stripe-mapping");
  const mapped = await mapVariantsOffline([variant()]);
  const prepared = prepareCheckoutIntent(req, { ...ctx, mapping: buildPriceMappingIndex(mapped.mappings) });
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  const paid = invoiceEvent({
    eventId: "evt_c1",
    intent,
    invoiceId: "in_c1",
    reason: "subscription_create",
    start: P1_START,
    end: P1_END,
  });
  const cancelSched = subscriptionEvent({
    eventId: "evt_c_sched",
    type: "customer.subscription.updated",
    intent,
    cancelAtPeriodEnd: true,
  });

  const scheduled = await runIsolatedPaymentRuntime({
    target: "isolated_fixture",
    variants: [variant()],
    request: req,
    checkoutContext: ctx,
    billingContext: billingCtx(null),
    providerEvents: [paid, cancelSched],
    webhookSecret: FAKE_WEBHOOK_SECRET,
    nowSeconds: NOW_EPOCH,
  });
  assert.equal(scheduled.ok, true);
  if (!scheduled.ok) return;
  assert.equal(scheduled.entitlement.state, "cancel_scheduled");
  assert.equal(scheduled.entitlement.mayOperate, true);

  const req2 = request({ idempotencyKey: "rt-cancel-2" });
  const prepared2 = prepareCheckoutIntent(req2, { ...ctx, mapping: buildPriceMappingIndex(mapped.mappings) });
  assert.ok(prepared2.ok);
  if (!prepared2.ok) return;
  const intent2 = prepared2.intent;
  const paid2 = invoiceEvent({
    eventId: "evt_c2",
    intent: intent2,
    invoiceId: "in_c2",
    reason: "subscription_create",
    start: P1_START,
    end: P1_END,
  });
  const deleted = subscriptionEvent({
    eventId: "evt_c_del",
    type: "customer.subscription.deleted",
    intent: intent2,
  });
  const closed = await runIsolatedPaymentRuntime({
    target: "isolated_fixture",
    variants: [variant()],
    request: req2,
    checkoutContext: ctx,
    billingContext: billingCtx(null),
    providerEvents: [paid2, deleted],
    webhookSecret: FAKE_WEBHOOK_SECRET,
    nowSeconds: NOW_EPOCH,
  });
  assert.equal(closed.ok, true);
  if (!closed.ok) return;
  assert.equal(closed.entitlement.mayOperate, false);
});

test("runtime: production target never runs even if checkout prepare would succeed", async () => {
  const r = await runIsolatedPaymentRuntime({
    target: "production",
    variants: [variant()],
    request: request(),
    checkoutContext: checkoutContext(),
    providerEvents: [],
    webhookSecret: FAKE_WEBHOOK_SECRET,
    nowSeconds: NOW_EPOCH,
  });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.blocker, "production_target_forbidden");
  assert.equal(r.purchaseCtaAllowed, false);
});

test("runtime readiness: fixture yes, stripe test/production no; CTA closed", () => {
  const r = buildCommercialRuntimeReadiness({
    stagingFoundationApplied: true,
    productionFoundationApplied: true,
    stagingSnapshotInstalled: true,
    productionSnapshotInstalled: false,
    snapshotExecuteGranted: false,
    stripeTestCredentialsConfigured: null,
  });
  assert.equal(r.isolatedFixtureRunnable, true);
  assert.equal(r.stripeTestModeRunnable, false);
  assert.equal(r.productionRunnable, false);
  assert.equal(r.purchaseCtaAllowed, false);
  assert.ok(r.blockers.includes("execute_grants_missing"));
  assert.equal(r.facts.productionSnapshotInstalled, false);
  assert.equal(evaluateActivation("enable_purchase_cta").allowed, false);
  assert.equal(NOW.toISOString().startsWith("2026-11-28"), true);
});
