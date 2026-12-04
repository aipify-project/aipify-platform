import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MERCHANT_LEDGER_RPC,
  MERCHANT_SETTLEMENT_ELIGIBILITY,
  MERCHANT_SETTLEMENT_MONEY_TRANSFER,
  MERCHANT_SETTLEMENT_SQL_CANDIDATE_V2,
  buildAgent2ResultsSummary,
  buildMonthlySeriesFromConversions,
  mapConversionEventsToActivity,
  mapSettlementRowsToActivity,
  type MerchantCommissionLedgerRow,
  type MerchantConversionListRow,
  type MerchantSettlementListRow,
} from "./merchant-ledger-contracts";
import {
  assertAgent1PaymentReadyForLedger,
  AGENT1_PAYMENT_REQUIREMENTS,
  AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
  type Agent1VerifiedPaymentEvent,
} from "./agent1-verified-payment-contract";
import {
  prepareCommissionOnPaid,
  prepareCommissionRefundCorrection,
  SETTLEMENT_REPORT_EXPORT,
} from "./commission-settlement-contracts";

describe("merchant ledger contracts", () => {
  it("names Core list RPCs for Agent 2 handoff", () => {
    assert.equal(
      MERCHANT_LEDGER_RPC.listConversionEvents,
      "list_sales_partner_merchant_conversion_events",
    );
    assert.equal(
      MERCHANT_LEDGER_RPC.listCommissionLedger,
      "list_sales_partner_merchant_commission_ledger",
    );
    assert.equal(
      MERCHANT_LEDGER_RPC.listSettlements,
      "list_sales_partner_merchant_settlements",
    );
    assert.equal(MERCHANT_SETTLEMENT_MONEY_TRANSFER, false);
    assert.equal(MERCHANT_SETTLEMENT_ELIGIBILITY.requiredEarningStatus, "earned");
    assert.ok(
      MERCHANT_SETTLEMENT_SQL_CANDIDATE_V2.includes("integrity_v2.sql"),
    );
  });

  it("maps conversions to Agent 2 activity items", () => {
    const rows: MerchantConversionListRow[] = [
      {
        id: "e1",
        provider: "shopify",
        provider_event_id: "pe1",
        provider_order_id: "o1",
        event_kind: "order_paid",
        currency: "NOK",
        net_eligible_minor: 10000,
        commission_minor: 1000,
        status: "registered",
        sales_link_token: "tok",
        seller_membership_id: "m1",
        occurred_at: "2026-12-01T00:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
      },
    ];
    const activity = mapConversionEventsToActivity(rows);
    assert.equal(activity.length, 1);
    assert.equal(activity[0].kind, "merchant_conversion");
    assert.match(activity[0].href, /tab=sales/);
  });

  it("maps settlements and monthly series from Core rows only", () => {
    const settlements: MerchantSettlementListRow[] = [
      {
        id: "s1",
        seller_membership_id: "m1",
        currency: "NOK",
        amount_minor: 500,
        status: "paid",
        external_reference: "BANK-1",
        notes: null,
        created_at: "2026-12-03T00:00:00Z",
        confirmed_at: "2026-12-03T00:00:00Z",
        line_count: 1,
      },
    ];
    const settleActivity = mapSettlementRowsToActivity(settlements);
    assert.equal(settleActivity[0]?.kind, "merchant_settlement_status");
    assert.match(settleActivity[0]!.href, /tab=settlements/);

    const series = buildMonthlySeriesFromConversions([
      {
        id: "e1",
        provider: "shopify",
        provider_event_id: "pe1",
        provider_order_id: "o1",
        event_kind: "order_paid",
        currency: "NOK",
        net_eligible_minor: 10000,
        commission_minor: 1000,
        status: "registered",
        sales_link_token: "tok",
        seller_membership_id: "m1",
        occurred_at: "2026-12-01T00:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "e2",
        provider: "shopify",
        provider_event_id: "pe2",
        provider_order_id: "o2",
        event_kind: "order_paid",
        currency: "NOK",
        net_eligible_minor: 5000,
        commission_minor: 500,
        status: "registered",
        sales_link_token: "tok",
        seller_membership_id: "m1",
        occurred_at: "2026-12-15T00:00:00Z",
        created_at: "2026-12-15T00:00:00Z",
      },
    ]);
    assert.equal(series.length, 1);
    assert.equal(series[0]?.month, "2026-12");
    assert.equal(series[0]?.revenueMinor, 15000);
    assert.equal(series[0]?.commissionMinor, 1500);
  });

  it("builds Agent 2 results summary without inventing currencies", () => {
    const ledger: MerchantCommissionLedgerRow[] = [
      {
        id: "1",
        conversion_event_id: "1",
        provider_order_id: "o1",
        currency: "NOK",
        net_eligible_minor: 5000,
        commission_minor: 500,
        payment_status: "payment_confirmed",
        earning_status: "earned",
        seller_membership_id: "m1",
        occurred_at: "2026-12-01T00:00:00Z",
        rule_snapshot: null,
      },
      {
        id: "2",
        conversion_event_id: "2",
        provider_order_id: "o2",
        currency: "NOK",
        net_eligible_minor: 2000,
        commission_minor: 200,
        payment_status: "payment_confirmed",
        earning_status: "registered",
        seller_membership_id: "m1",
        occurred_at: "2026-12-02T00:00:00Z",
        rule_snapshot: null,
      },
    ];
    const settlements: MerchantSettlementListRow[] = [
      {
        id: "s1",
        seller_membership_id: "m1",
        currency: "NOK",
        amount_minor: 500,
        status: "paid",
        external_reference: "BANK-1",
        notes: null,
        created_at: "2026-12-03T00:00:00Z",
        confirmed_at: "2026-12-03T00:00:00Z",
        line_count: 1,
      },
      {
        id: "s2",
        seller_membership_id: "m1",
        currency: "NOK",
        amount_minor: 200,
        status: "ready",
        external_reference: null,
        notes: null,
        created_at: "2026-12-04T00:00:00Z",
        confirmed_at: null,
        line_count: 1,
      },
    ];
    const summary = buildAgent2ResultsSummary(ledger, settlements);
    assert.equal(summary.earnedCommissionMinorByCurrency.NOK, 700);
    assert.equal(summary.paidSettlementMinorByCurrency.NOK, 500);
    assert.equal(summary.pendingQualificationCount, 1);
    assert.equal(summary.readySettlementCount, 1);
  });
});

describe("Agent 1 verified payment contract", () => {
  it("rejects unsigned or non-captured payments", () => {
    const base: Agent1VerifiedPaymentEvent = {
      contractId: AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
      ownerTenantId: "11111111-1111-1111-1111-111111111111",
      programId: "22222222-2222-2222-2222-222222222222",
      provider: "shopify",
      providerStoreId: "store-1",
      providerEventId: "evt-1",
      economicOrderId: "ord-1",
      billingPeriodId: null,
      eventKind: "order_paid",
      paidCaptured: false,
      currency: "NOK",
      netEligibleMinor: 1000,
      salesLinkToken: null,
      sellerMembershipId: null,
      occurredAtIso: "2026-12-01T00:00:00Z",
      idempotencyKey: "idem-1",
      signatureValid: false,
      originalEconomicCommissionKey: null,
    };
    const bad = assertAgent1PaymentReadyForLedger(base);
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.ok(bad.reasons.includes("signature_invalid"));
      assert.ok(bad.reasons.includes("paid_not_captured"));
    }
    const good = assertAgent1PaymentReadyForLedger({
      ...base,
      paidCaptured: true,
      signatureValid: true,
    });
    assert.equal(good.ok, true);
    assert.equal(AGENT1_PAYMENT_REQUIREMENTS.separateFromAipifySubscriptionStripe, true);
  });
});

describe("commission settlement contracts", () => {
  it("registers commission on paid and reverses on full refund", () => {
    const paid = prepareCommissionOnPaid({
      snapshot: { mode: "percent", basisPoints: 1000, currency: "NOK" },
      eligibleNetMinor: 10000,
    });
    assert.equal(paid.commissionMinor, 1000);
    assert.equal(paid.earningPhase, "registered");
    const refund = prepareCommissionRefundCorrection({
      snapshot: { mode: "percent", basisPoints: 1000, currency: "NOK" },
      originalEligibleNetMinor: 10000,
      remainingEligibleNetMinor: 0,
      originalCommissionMinor: 1000,
    });
    assert.equal(refund.commissionMinor, 0);
    assert.equal(refund.paymentPhase, "refunded");
    assert.equal(SETTLEMENT_REPORT_EXPORT.moneyTransfer, false);
  });
});
