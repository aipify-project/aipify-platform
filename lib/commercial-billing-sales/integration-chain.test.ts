/**
 * AIPIFY_COMMERCIAL_REVENUE_INTEGRATION_MASTER_V3 — local fixture end-to-end chain.
 *
 *   product mapping → checkout intent (CTA closed) → signed webhook → entitlement activate
 *   → receipt DTO → commission register/earn → verified-purchase analytics
 *
 * Offline only: no Stripe, no Supabase, no network, no env reads. Fixture secret, fixture price ids,
 * fixture session ids. `purchaseCtaAllowed` is asserted `false` at every step.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAgent2CheckoutIntentDto,
  buildAgent2EntitlementStateDto,
  buildAgent2ProductDetailActivationContract,
  buildAgent2ReceiptReadDto,
  buildAgent3SupportNotificationEnvelope,
  buildCommercialNotifications,
  buildCustomerPaymentHistory,
  buildPriceMappingIndex,
  buildVerifiedPurchaseAnalyticsEvent,
  buildWebhookSignatureHeader,
  COMMERCIAL_PURCHASE_ANALYTICS_EVENT,
  createTestCheckoutAdapter,
  createTestPriceAdapter,
  evaluateActivation,
  interpretCheckoutReturn,
  LIVE_CHECKOUT_ADAPTER_DISABLED,
  prepareCheckoutIntent,
  planProductCenterStripeMapping,
  processVerifiedProviderEvent,
  resolveActivationReadinessForEnvironment,
  saleLedgerBalanceMinor,
  verifyWebhookSignature,
  type BillingContext,
  type BillingState,
  type BillingStepResult,
  type CheckoutIntent,
  type PriceVersionMapping,
  type RawProviderEvent,
} from "./index";
import {
  APPROVED_SELLER,
  billingCtx,
  checkoutContext,
  FAKE_WEBHOOK_SECRET,
  invoiceEvent,
  MONTHLY,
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
  stateWith,
  T_A,
  T_B,
  variant,
  YEARLY,
} from "./test-fixtures";

// ------------------------------------------------------------------ local harness

/** Product Center fixture → mapping plan → offline provider-price adapter → price index. */
async function mapProductCenterFixture() {
  const plan = planProductCenterStripeMapping({ variants: [variant()] });
  const adapter = createTestPriceAdapter();
  const mappings: PriceVersionMapping[] = [];
  for (const e of plan.entries) {
    if (e.kind !== "paid") continue;
    const r = await adapter.ensurePrice(e);
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.equal(r.fixture, true);
    mappings.push({
      priceVersionId: e.priceVersionId,
      productKey: e.productKey,
      variantKey: e.variantKey,
      interval: e.interval,
      currency: e.currency,
      amountMinor: e.amountMinor,
      vatLabel: e.vatLabel,
      providerPriceId: r.providerPriceId,
      status: "active",
      supersedesPriceVersionId: null,
    });
  }
  return { plan, adapter, mappings, index: buildPriceMappingIndex(mappings) };
}

function attributedRequest(over: Parameters<typeof request>[0] = {}) {
  return request({ salesLinkCode: SALES_CODE, ...over });
}

function prepareAttributed(mappingIndex: ReturnType<typeof buildPriceMappingIndex>, over: Parameters<typeof request>[0] = {}) {
  return prepareCheckoutIntent(
    attributedRequest(over),
    checkoutContext({ mapping: mappingIndex, salesLink: salesLink(), seller: APPROVED_SELLER }),
  );
}

type Ingest = {
  verified: boolean;
  reason: string | null;
  state: BillingState;
  step: (BillingStepResult & { normalized: unknown }) | null;
};

/**
 * Local stand-in for the webhook route: signature is verified over the exact payload bytes BEFORE
 * anything touches billing state. An unverified delivery can never change state.
 */
function ingestSigned(
  state: BillingState,
  raw: RawProviderEvent,
  opts: {
    secret?: string | null;
    header?: string | null;
    signedPayload?: string;
    timestamp?: number;
    nowSeconds?: number;
    ctx?: BillingContext;
  } = {},
): Ingest {
  const payload = JSON.stringify(raw);
  const ts = opts.timestamp ?? NOW_EPOCH;
  const header =
    opts.header !== undefined ? opts.header : buildWebhookSignatureHeader(opts.signedPayload ?? payload, FAKE_WEBHOOK_SECRET, ts);
  const v = verifyWebhookSignature({
    payload,
    header,
    secret: opts.secret === undefined ? FAKE_WEBHOOK_SECRET : opts.secret,
    nowSeconds: opts.nowSeconds ?? NOW_EPOCH,
  });
  if (!v.verified) return { verified: false, reason: v.reason, state, step: null };
  const step = processVerifiedProviderEvent(state, raw, opts.ctx ?? billingCtx());
  return { verified: true, reason: null, state: step.state, step };
}

const entKey = (tenant = T_A) => `${tenant}::kompis_web`;

function month1(intent: CheckoutIntent, id = "evt_1", inv = "in_1") {
  return invoiceEvent({ eventId: id, intent, invoiceId: inv, reason: "subscription_create", start: P1_START, end: P1_END });
}
function month2(intent: CheckoutIntent, id = "evt_2", inv = "in_2") {
  return invoiceEvent({ eventId: id, intent, invoiceId: inv, reason: "subscription_cycle", start: P2_START, end: P2_END });
}

function entitlementDto(state: BillingState, tenant = T_A) {
  return buildAgent2EntitlementStateDto({
    callerTenantId: tenant,
    productKey: "kompis_web",
    record: state.entitlements[entKey(tenant)],
    now: NOW,
  });
}

function onlySale(state: BillingState) {
  const sales = Object.values(state.commission.sales);
  assert.equal(sales.length, 1);
  return sales[0];
}

// ------------------------------------------------------------------ happy path

test("chain: mapping → intent → signed webhook → entitlement → receipt → commission → verified analytics", async () => {
  // 1. Product mapping (Product Center fixture, offline adapter, no provider writes)
  const mapped = await mapProductCenterFixture();
  assert.equal(mapped.plan.providerWritesPerformed, false);
  assert.equal(mapped.plan.paidCount, 2);
  assert.equal(mapped.mappings.length, 2);
  const month = mapped.mappings.find((m) => m.interval === "month");
  const year = mapped.mappings.find((m) => m.interval === "year");
  assert.equal(month?.priceVersionId, MONTHLY.priceVersionId);
  assert.equal(year?.priceVersionId, YEARLY.priceVersionId);
  assert.ok(month?.providerPriceId?.startsWith("price_fixture_"));

  // 2. Checkout intent — server-priced, CTA closed, live session creation closed
  const prepared = prepareAttributed(mapped.index);
  assert.equal(prepared.ok, true);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  assert.equal(intent.status, "prepared");
  assert.equal(intent.paymentConfirmed, false);
  assert.equal(intent.liveSessionCreationEnabled, false);
  assert.equal(intent.expectedFirstChargeMinor, MONTHLY_GROSS);
  assert.equal(intent.attribution?.linkCode, SALES_CODE);

  const checkoutDto = buildAgent2CheckoutIntentDto({
    callerTenantId: T_A,
    productKey: "kompis_web",
    variantKey: "standard",
    interval: "month",
    result: prepared,
  });
  assert.equal(checkoutDto.purchaseCtaAllowed, false);
  assert.equal(checkoutDto.checkoutLive, false);
  assert.equal(checkoutDto.blocker, "live_checkout_closed");
  assert.equal(checkoutDto.intent?.paymentConfirmed, false);
  assert.equal(checkoutDto.intent?.liveSessionCreationEnabled, false);
  assert.equal(checkoutDto.intent?.attributed, true);
  // Client-safe projection: no provider price id, no partner ids, no commission.
  const dtoJson = JSON.stringify(checkoutDto);
  assert.equal(dtoJson.includes("price_fixture_"), false);
  assert.equal(dtoJson.includes("partner_1"), false);
  assert.equal(dtoJson.includes("auth_partner"), false);

  // Live adapter closed; test adapter yields a fixture session only; return URL is never proof.
  assert.deepEqual(await LIVE_CHECKOUT_ADAPTER_DISABLED.createSession(intent), { ok: false, reason: "live_checkout_disabled" });
  const session = await createTestCheckoutAdapter().createSession(intent);
  assert.equal(session.ok && session.fixture, true);
  assert.deepEqual(interpretCheckoutReturn({ sessionId: "cs_fixture_x", status: "complete" }), {
    paymentConfirmed: false,
    activation: "webhook_required",
    entitlementChange: "none",
  });

  // Server registers the intent: entitlement exists but is NOT operational.
  let state = stateWith(intent);
  const pending = entitlementDto(state);
  assert.equal(pending.state, "pending_payment");
  assert.equal(pending.mayOperate, false);
  assert.equal(pending.purchaseCtaAllowed, false);
  assert.equal(pending.isFreeAccess, false);

  // 3. Signed webhook (fixture secret) → first period captured → entitlement activates
  const first = ingestSigned(state, month1(intent));
  assert.equal(first.verified, true);
  assert.equal(first.step?.outcome.kind, "applied");
  state = first.state;
  assert.ok(first.step?.effects.some((e) => e.type === "entitlement_activated"));
  assert.ok(first.step?.effects.some((e) => e.type === "payment_succeeded"));
  assert.ok(first.step?.effects.some((e) => e.type === "commission_registered"));
  assert.ok(!first.step?.effects.some((e) => e.type === "commission_earned"));

  const active = entitlementDto(state);
  assert.equal(active.state, "active");
  assert.equal(active.mayOperate, true);
  assert.equal(active.accessKind, "paid");
  assert.equal(active.billingReachable, true);
  assert.equal(active.purchaseCtaAllowed, false);

  // 4. Receipt DTO — only from the tenant-scoped ledger, nothing fabricated
  const history = buildCustomerPaymentHistory({ callerTenantId: T_A, payments: Object.values(state.payments) });
  const receipt = buildAgent2ReceiptReadDto({ history, paymentId: "in_1" });
  assert.equal(receipt.available, true);
  if (receipt.available) {
    assert.equal(receipt.tenantId, T_A);
    assert.equal(receipt.receipt.amountMinor, MONTHLY_GROSS);
    assert.equal(receipt.receipt.currency, "NOK");
    assert.equal(receipt.receipt.status, "captured");
    assert.equal(receipt.documentUrl, null);
    assert.equal(receipt.fabricatesDocuments, false);
    assert.equal(receipt.sendsEmail, false);
    assert.equal(receipt.doubleBillingSuspected, false);
  }

  // 5. Commission: registered after paid period 1, earned only after paid period 2 (fixed amount)
  assert.equal(onlySale(state).status, "registered");
  assert.equal(saleLedgerBalanceMinor(state.commission, onlySale(state).saleKey), 0);
  const second = ingestSigned(state, month2(intent));
  assert.equal(second.step?.outcome.kind, "applied");
  state = second.state;
  assert.equal(onlySale(state).status, "earned");
  assert.equal(saleLedgerBalanceMinor(state.commission, onlySale(state).saleKey), 12300);
  assert.ok(second.step?.effects.some((e) => e.type === "commission_earned"));

  // Notifications: commission events stay seller-side, never routed to the customer tenant.
  const envelopes = buildCommercialNotifications([...(first.step?.effects ?? []), ...(second.step?.effects ?? [])]).map(
    buildAgent3SupportNotificationEnvelope,
  );
  const commissionEnv = envelopes.filter((e) => e.notification.event === "commercial.commission_earned");
  assert.equal(commissionEnv.length, 1);
  assert.equal(commissionEnv[0].audience, "seller_side");
  assert.equal(commissionEnv[0].routeToCustomerTenant, false);
  assert.ok(envelopes.some((e) => e.notification.event === "commercial.entitlement_activated" && e.routeToCustomerTenant));

  // 6. Verified-purchase analytics — ledger payment + consent + first period + once
  const p1 = state.payments["in_1"];
  const emitted = buildVerifiedPurchaseAnalyticsEvent({
    payment: p1,
    callerTenantId: T_A,
    consent: { analyticsConsentGranted: true },
  });
  assert.equal(emitted.ok, true);
  if (emitted.ok) {
    assert.equal(emitted.event.event, COMMERCIAL_PURCHASE_ANALYTICS_EVENT);
    assert.equal(emitted.event.source, "verified_payment_ledger");
    assert.equal(emitted.event.amountMinor, MONTHLY_GROSS);
    assert.equal(emitted.event.containsPii, false);
    assert.equal(emitted.event.deliveryImplemented, false);
    const again = buildVerifiedPurchaseAnalyticsEvent({
      payment: p1,
      callerTenantId: T_A,
      consent: { analyticsConsentGranted: true },
      emittedDedupeKeys: new Set([emitted.event.dedupeKey]),
    });
    assert.deepEqual(again, { ok: false, reason: "already_emitted" });
  }
  assert.deepEqual(
    buildVerifiedPurchaseAnalyticsEvent({ payment: p1, callerTenantId: T_A, consent: { analyticsConsentGranted: null } }),
    { ok: false, reason: "consent_missing" },
  );
  assert.deepEqual(
    buildVerifiedPurchaseAnalyticsEvent({ payment: state.payments["in_2"], callerTenantId: T_A, consent: { analyticsConsentGranted: true } }),
    { ok: false, reason: "not_first_purchase_period" },
  );

  // Product-detail contract: the CTA stays closed even with the full chain complete.
  const contract = buildAgent2ProductDetailActivationContract({
    checkout: checkoutDto,
    entitlement: entitlementDto(state),
    receipt,
  });
  assert.equal(contract.purchaseCtaAllowed, false);
  assert.equal(contract.purchaseCtaGate.allowed, false);
});

test("chain: purchase CTA / checkout / Stripe live stay closed even with every fact true (no live)", () => {
  const allFacts = {
    stagingFoundationApplied: true,
    productionFoundationApplied: true,
    snapshotRpcAvailable: true,
    productionSnapshotRpcAvailable: true,
    snapshotRpcExecuteGranted: true,
    // writer flips from a caller are ignored by design
    stripeLive: true,
    checkoutLive: true,
  } as never;
  for (const action of ["enable_purchase_cta", "create_live_checkout_session", "create_stripe_live_objects", "grant_snapshot_rpc_execute", "apply_production_snapshot_read_sql"] as const) {
    const d = evaluateActivation(action, allFacts);
    assert.equal(d.allowed, false, action);
    if (!d.allowed) assert.ok(d.reasons.includes("writer_locked_in_code") && d.reasons.includes("owner_approval_required"), action);
  }
  // Staging service_role EXECUTE opens the non-writer snapshot read gate; Production stays closed.
  assert.equal(evaluateActivation("read_license_snapshot_rpc", resolveActivationReadinessForEnvironment("staging")).allowed, true);
  assert.equal(evaluateActivation("read_license_snapshot_rpc", resolveActivationReadinessForEnvironment("production")).allowed, false);
});

// ------------------------------------------------------------------ negatives

test("chain negative: wrong tenant — DTOs, ledger, webhook metadata and analytics never cross tenants", async () => {
  const mapped = await mapProductCenterFixture();
  const prepared = prepareAttributed(mapped.index);
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;

  // Intent prepared for A is never projected to B.
  const crossDto = buildAgent2CheckoutIntentDto({ callerTenantId: T_B, productKey: "kompis_web", variantKey: "standard", interval: "month", result: prepared });
  assert.equal(crossDto.intent, null);
  assert.equal(crossDto.blocker, "cross_tenant_forbidden");
  assert.equal(crossDto.purchaseCtaAllowed, false);
  const noTenant = buildAgent2CheckoutIntentDto({ callerTenantId: " ", productKey: "kompis_web", variantKey: "standard", interval: "month", result: prepared });
  assert.equal(noTenant.blocker, "tenant_required");

  // Webhook claiming tenant B for A's intent is quarantined; A stays pending.
  const st = stateWith(intent);
  const forged = ingestSigned(st, invoiceEvent({ eventId: "evt_forged", intent, invoiceId: "in_forged", reason: "subscription_create", start: P1_START, end: P1_END, tenant: T_B }));
  assert.equal(forged.verified, true); // genuinely signed — still refused on content
  assert.deepEqual(forged.step?.outcome, { kind: "quarantined", reason: "tenant_mismatch" });
  assert.equal(Object.keys(forged.state.payments).length, 0);
  assert.equal(entitlementDto(forged.state).mayOperate, false);

  // Legit payment for A: B sees no entitlement, no receipt, no analytics.
  const paid = ingestSigned(st, month1(intent)).state;
  const bEnt = entitlementDto(paid, T_B);
  assert.equal(bEnt.accessKind, "none");
  assert.equal(bEnt.mayOperate, false);
  const bHistory = buildCustomerPaymentHistory({ callerTenantId: T_B, payments: Object.values(paid.payments) });
  assert.equal(bHistory.items.length, 0);
  assert.deepEqual(buildAgent2ReceiptReadDto({ history: bHistory, paymentId: "in_1" }), {
    available: false,
    tenantId: T_B,
    reason: "payment_not_found",
    fabricatesDocuments: false,
    sendsEmail: false,
  });
  assert.deepEqual(
    buildVerifiedPurchaseAnalyticsEvent({ payment: paid.payments["in_1"], callerTenantId: T_B, consent: { analyticsConsentGranted: true } }),
    { ok: false, reason: "tenant_mismatch" },
  );
});

test("chain negative: bad signature — tampered, wrong secret, stale, missing, malformed deliveries never change state", async () => {
  const mapped = await mapProductCenterFixture();
  const prepared = prepareAttributed(mapped.index);
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  const st = stateWith(intent);
  const raw = month1(intent);

  const cases: Array<[string, Ingest]> = [
    ["tampered payload", ingestSigned(st, raw, { signedPayload: JSON.stringify({ ...raw, id: "evt_other" }) })],
    ["wrong secret", ingestSigned(st, raw, { header: buildWebhookSignatureHeader(JSON.stringify(raw), "whsec_WRONG_FIXTURE", NOW_EPOCH) })],
    ["stale timestamp", ingestSigned(st, raw, { timestamp: NOW_EPOCH - 3600 })],
    ["missing header", ingestSigned(st, raw, { header: null })],
    ["malformed header", ingestSigned(st, raw, { header: "garbage" })],
    ["secret not configured", ingestSigned(st, raw, { secret: null })],
  ];
  const expectedReason: Record<string, string> = {
    "tampered payload": "signature_mismatch",
    "wrong secret": "signature_mismatch",
    "stale timestamp": "timestamp_out_of_tolerance",
    "missing header": "header_missing",
    "malformed header": "header_malformed",
    "secret not configured": "secret_not_configured",
  };
  for (const [label, r] of cases) {
    assert.equal(r.verified, false, label);
    assert.equal(r.reason, expectedReason[label], label);
    assert.equal(r.step, null, label);
    assert.equal(r.state, st, `${label}: state object untouched`);
    assert.equal(entitlementDto(r.state).state, "pending_payment", label);
    assert.equal(Object.keys(r.state.payments).length, 0, label);
    assert.equal(Object.keys(r.state.commission.sales).length, 0, label);
  }

  // A correctly signed live-mode event is still refused by the reducer (live wiring disabled).
  const live = { ...raw, livemode: true } as RawProviderEvent;
  const liveStep = ingestSigned(st, live);
  assert.equal(liveStep.verified, true);
  assert.deepEqual(liveStep.step?.outcome, { kind: "quarantined", reason: "live_event_rejected" });
  assert.equal(entitlementDto(liveStep.state).mayOperate, false);
});

test("chain negative: replay — same signed event, same invoice under another event type, and analytics dedupe", async () => {
  const mapped = await mapProductCenterFixture();
  const prepared = prepareAttributed(mapped.index);
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;

  const once = ingestSigned(stateWith(intent), month1(intent));
  const replay = ingestSigned(once.state, month1(intent));
  assert.equal(replay.verified, true);
  assert.deepEqual(replay.step?.outcome, { kind: "duplicate_ignored", reason: "event_replayed" });
  assert.equal(Object.keys(replay.state.payments).length, 1);
  assert.equal(replay.state.subscriptions[intent.intentId].paidPeriods, 1);

  const sibling = ingestSigned(
    once.state,
    invoiceEvent({ eventId: "evt_1b", type: "invoice.payment_succeeded", intent, invoiceId: "in_1", reason: "subscription_create", start: P1_START, end: P1_END }),
  );
  assert.deepEqual(sibling.step?.outcome, { kind: "duplicate_ignored", reason: "payment_already_recorded" });
  assert.equal(onlySale(sibling.state).paidPeriods, 1);
  assert.equal(onlySale(sibling.state).status, "registered");
  assert.equal(sibling.state.commission.entries.filter((e) => e.type === "registered").length, 1);

  // Replayed delivery of the same payment can never emit analytics twice.
  const first = buildVerifiedPurchaseAnalyticsEvent({ payment: replay.state.payments["in_1"], callerTenantId: T_A, consent: { analyticsConsentGranted: true } });
  assert.ok(first.ok);
  if (first.ok) {
    const second = buildVerifiedPurchaseAnalyticsEvent({
      payment: replay.state.payments["in_1"],
      callerTenantId: T_A,
      consent: { analyticsConsentGranted: true },
      emittedDedupeKeys: [first.event.dedupeKey],
    });
    assert.deepEqual(second, { ok: false, reason: "already_emitted" });
  }
});

test("chain negative: wrong currency — checkout request and webhook both fail closed", async () => {
  const mapped = await mapProductCenterFixture();

  // Checkout: mapping is NOK only; a SEK request resolves to no mapping and no intent exists.
  const sek = prepareAttributed(mapped.index, { currency: "SEK", idempotencyKey: "idem-sek" });
  assert.equal(sek.ok, false);
  if (!sek.ok) assert.equal(sek.reason, "mapping_missing");
  const sekDto = buildAgent2CheckoutIntentDto({ callerTenantId: T_A, productKey: "kompis_web", variantKey: "standard", interval: "month", result: sek });
  assert.equal(sekDto.intent, null);
  assert.equal(sekDto.blocker, "mapping_missing");
  assert.equal(sekDto.purchaseCtaAllowed, false);

  // Webhook: payment in SEK for a NOK intent is quarantined; no activation, no commission.
  const ok = prepareAttributed(mapped.index);
  assert.ok(ok.ok);
  if (!ok.ok) return;
  const intent = ok.intent;
  const r = ingestSigned(
    stateWith(intent),
    invoiceEvent({ eventId: "evt_sek", intent, invoiceId: "in_sek", reason: "subscription_create", start: P1_START, end: P1_END, currency: "sek" }),
  );
  assert.deepEqual(r.step?.outcome, { kind: "quarantined", reason: "currency_mismatch" });
  assert.equal(entitlementDto(r.state).mayOperate, false);
  assert.equal(Object.keys(r.state.payments).length, 0);
  assert.equal(Object.keys(r.state.commission.sales).length, 0);
  // Replaying the quarantined delivery stays inert.
  assert.equal(ingestSigned(r.state, invoiceEvent({ eventId: "evt_sek", intent, invoiceId: "in_sek", reason: "subscription_create", start: P1_START, end: P1_END, currency: "sek" })).step?.outcome.kind, "duplicate_ignored");
});

test("chain negative: missing mapping — unmapped variant/interval/provider binding never yields an intent or a payment", async () => {
  const mapped = await mapProductCenterFixture();

  // Unknown variant and unoffered interval (no fallback to another interval).
  for (const [label, over] of [
    ["variant not mapped", { variantKey: "pro" }],
    ["interval not mapped", { interval: "one_time" as const }],
  ] as const) {
    const r = prepareAttributed(mapped.index, { ...over, idempotencyKey: `idem-${label}` });
    assert.equal(r.ok, false, label);
    if (!r.ok) assert.equal(r.reason, "mapping_missing", label);
    const dto = buildAgent2CheckoutIntentDto({
      callerTenantId: T_A,
      productKey: "kompis_web",
      variantKey: "standard",
      interval: "month",
      result: r,
    });
    assert.equal(dto.intent, null, label);
    assert.equal(dto.purchaseCtaAllowed, false, label);
  }

  // Empty index.
  const empty = prepareCheckoutIntent(attributedRequest({ idempotencyKey: "idem-empty" }), checkoutContext({ mapping: buildPriceMappingIndex([]) }));
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.reason, "mapping_missing");

  // Mapping exists but no provider price bound yet.
  const unbound = buildPriceMappingIndex(mapped.mappings.map((m) => ({ ...m, providerPriceId: null })));
  const u = prepareCheckoutIntent(attributedRequest({ idempotencyKey: "idem-unbound" }), checkoutContext({ mapping: unbound }));
  assert.equal(u.ok, false);
  if (!u.ok) assert.equal(u.reason, "provider_price_not_bound");

  // Webhook line item with an unmapped provider price is quarantined as unknown_mapping.
  const ok = prepareAttributed(mapped.index);
  assert.ok(ok.ok);
  if (!ok.ok) return;
  const intent = ok.intent;
  const r = ingestSigned(
    stateWith(intent),
    invoiceEvent({ eventId: "evt_price", intent, invoiceId: "in_price", reason: "subscription_create", start: P1_START, end: P1_END, priceId: "price_not_in_mapping" }),
  );
  assert.deepEqual(r.step?.outcome, { kind: "quarantined", reason: "unknown_mapping" });
  assert.equal(entitlementDto(r.state).mayOperate, false);

  // Unknown intent id from a validly signed event.
  const unknownIntent = ingestSigned(
    stateWith(intent),
    invoiceEvent({ eventId: "evt_unk", intent, invoiceId: "in_unk", reason: "subscription_create", start: P1_START, end: P1_END, intentIdOverride: "ci_unknown", sub: "sub_unknown" }),
  );
  assert.deepEqual(unknownIntent.step?.outcome, { kind: "quarantined", reason: "unknown_mapping" });
});

test("chain negative: refund reverses — commission reversed, entitlement revoked, receipt shows refund, analytics withdrawn", async () => {
  const mapped = await mapProductCenterFixture();
  const prepared = prepareAttributed(mapped.index);
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  const full = { eventId: "evt_refund", invoiceId: "in_1", amount: MONTHLY_GROSS, refunded: MONTHLY_GROSS };

  // A. Refund before the earn threshold: commission reversed (never earned), access revoked.
  const a1 = ingestSigned(stateWith(intent), month1(intent)).state;
  const a2 = ingestSigned(a1, refundEvent(full));
  assert.equal(a2.step?.outcome.kind, "applied");
  assert.equal(a2.state.entitlements[entKey()].state, "revoked");
  assert.equal(entitlementDto(a2.state).mayOperate, false);
  assert.equal(onlySale(a2.state).status, "reversed");
  assert.equal(saleLedgerBalanceMinor(a2.state.commission, onlySale(a2.state).saleKey), 0);
  assert.deepEqual(a2.state.commission.entries.map((e) => e.type), ["registered", "reversal"]);
  assert.ok(a2.step?.effects.some((e) => e.type === "refund_processed"));
  const aReceipt = buildAgent2ReceiptReadDto({
    history: buildCustomerPaymentHistory({ callerTenantId: T_A, payments: Object.values(a2.state.payments) }),
    paymentId: "in_1",
  });
  assert.equal(aReceipt.available && aReceipt.receipt.status, "refunded");
  assert.equal(aReceipt.available && aReceipt.receipt.refundedMinor, MONTHLY_GROSS);
  // A refunded payment is no longer a clean verified-purchase signal.
  assert.deepEqual(
    buildVerifiedPurchaseAnalyticsEvent({ payment: a2.state.payments["in_1"], callerTenantId: T_A, consent: { analyticsConsentGranted: true } }),
    { ok: false, reason: "payment_not_verified_captured" },
  );
  // Replayed refund is idempotent.
  const aReplay = ingestSigned(a2.state, refundEvent({ ...full, eventId: "evt_refund_2" }));
  assert.deepEqual(aReplay.step?.outcome, { kind: "duplicate_ignored", reason: "refund_already_recorded" });

  // B. Refund after earn: negative reversal entry brings the ledger balance back to 0; history kept.
  const b1 = ingestSigned(ingestSigned(stateWith(intent), month1(intent)).state, month2(intent)).state;
  assert.equal(onlySale(b1).status, "earned");
  assert.equal(saleLedgerBalanceMinor(b1.commission, onlySale(b1).saleKey), 12300);
  const b2 = ingestSigned(b1, refundEvent(full));
  assert.equal(onlySale(b2.state).status, "reversed");
  assert.equal(saleLedgerBalanceMinor(b2.state.commission, onlySale(b2.state).saleKey), 0);
  assert.ok(b2.state.commission.entries.some((e) => e.type === "reversal" && e.amountMinor === -12300));
  assert.ok(b2.step?.effects.some((e) => e.type === "commission_reversed" && e.detail === "-12300"));
  assert.deepEqual(b2.state.commission.entries.map((e) => e.type), ["registered", "earned", "reversal"]);
  // Refunding an OLDER period does not revoke the still-paid current period.
  assert.equal(entitlementDto(b2.state).state, "active");
  assert.equal(entitlementDto(b2.state).mayOperate, true);

  // The seller-side reversal notification never reaches the customer tenant.
  const env = buildCommercialNotifications(b2.step?.effects ?? []).map(buildAgent3SupportNotificationEnvelope);
  const reversal = env.find((e) => e.notification.event === "commercial.commission_reversed");
  assert.equal(reversal?.audience, "seller_side");
  assert.equal(reversal?.routeToCustomerTenant, false);
});

test("chain: unattributed purchase completes the chain without touching the commission ledger", async () => {
  const mapped = await mapProductCenterFixture();
  const prepared = prepareCheckoutIntent(request({ idempotencyKey: "idem-plain" }), checkoutContext({ mapping: mapped.index }));
  assert.ok(prepared.ok);
  if (!prepared.ok) return;
  const intent = prepared.intent;
  assert.equal(intent.attribution, null);
  const state = ingestSigned(ingestSigned(stateWith(intent), month1(intent)).state, month2(intent)).state;
  assert.equal(entitlementDto(state).mayOperate, true);
  assert.equal(Object.keys(state.commission.sales).length, 0);
  assert.equal(state.commission.entries.length, 0);
  const analytics = buildVerifiedPurchaseAnalyticsEvent({ payment: state.payments["in_1"], callerTenantId: T_A, consent: { analyticsConsentGranted: true } });
  assert.equal(analytics.ok, true);
});
