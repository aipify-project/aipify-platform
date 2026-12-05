import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPANY_SELLER_RESULTS_DEFINITION,
  COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256,
  COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V2_SHA256,
  COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256,
  COMPANY_SELLER_RESULTS_PERIOD_BOUND,
  aggregateCompanySellerResults,
  companySellerResultsUnavailable,
  economicSaleKey,
  inCompanySellerPeriod,
  isPayableEventBlockedByAdjustment,
  isSettlementEligibleEvent,
  mapCompanySellerResultsFromRpc,
} from "./company-seller-results-contract";

const members = [
  {
    membershipId: "m1",
    sellerUserId: "u1",
    displayName: "Ada",
    role: "seller",
    status: "active",
  },
  {
    membershipId: "m2",
    sellerUserId: "u2",
    displayName: "Bo",
    role: "seller",
    status: "active",
  },
];

describe("company-seller-results-contract v3", () => {
  it("uses v3 definition and seals V1/V2 hold hashes", () => {
    assert.equal(COMPANY_SELLER_RESULTS_DEFINITION, "merchant_company_seller_results_v3");
    assert.equal(
      COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256,
      "c938ce7cb1309d431fd85f06a10dc004eaf8b81bf08f2f52274e0d6bbd7771ac",
    );
    assert.equal(
      COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V2_SHA256,
      "f5293d6767d70a8dd21c6d48029df1477847330feec87e944d3b78400c46822b",
    );
    assert.equal(COMPANY_SELLER_RESULTS_PERIOD_BOUND, "half_open_start_inclusive_end_exclusive");
    assert.equal(COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256.length, 64);
  });

  it("half-open period excludes end bound", () => {
    assert.equal(
      inCompanySellerPeriod("2026-11-30T00:00:00.000Z", "2026-11-01T00:00:00.000Z", "2026-11-30T00:00:00.000Z"),
      false,
    );
    assert.equal(
      inCompanySellerPeriod("2026-11-29T23:59:59.000Z", "2026-11-01T00:00:00.000Z", "2026-11-30T00:00:00.000Z"),
      true,
    );
  });

  it("dedupes same order id across providers as distinct confirmed sales", () => {
    assert.notEqual(
      economicSaleKey("shopify", "ord-1"),
      economicSaleKey("woocommerce", "ord-1"),
    );
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          provider: "shopify",
          provider_order_id: "ord-1",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 1000,
          commission_minor: 100,
          status: "earned",
          occurred_at: "2026-11-01T10:00:00.000Z",
        },
        {
          id: "e2",
          seller_membership_id: "m1",
          provider: "woocommerce",
          provider_order_id: "ord-1",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 2000,
          commission_minor: 200,
          status: "earned",
          occurred_at: "2026-11-01T11:00:00.000Z",
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    const ada = r.rows.find((x) => x.sellerMembershipId === "m1")!;
    assert.equal(ada.confirmedOrdersCount, 2);
    assert.equal(ada.eligibleOrdersCount, 2);
  });

  it("keeps historical confirmed sales after chargeback; eligible drops", () => {
    const paid = {
      id: "e1",
      seller_membership_id: "m1",
      provider: "shopify",
      provider_order_id: "ord-1",
      event_kind: "order_paid",
      currency: "NOK",
      net_eligible_minor: 1000,
      commission_minor: 100,
      status: "earned",
      occurred_at: "2026-11-01T10:00:00.000Z",
    };
    const cb = {
      id: "e2",
      seller_membership_id: "m1",
      provider: "shopify",
      provider_order_id: "ord-1",
      event_kind: "chargeback",
      currency: "NOK",
      net_eligible_minor: 1000,
      commission_minor: 0,
      status: "reversed",
      occurred_at: "2026-11-02T10:00:00.000Z",
    };
    assert.equal(isPayableEventBlockedByAdjustment(paid, [paid, cb]), true);
    assert.equal(isSettlementEligibleEvent(paid, [paid, cb]), false);
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [paid, cb],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    const ada = r.rows.find((x) => x.sellerMembershipId === "m1")!;
    assert.equal(ada.confirmedOrdersCount, 1);
    assert.equal(ada.eligibleOrdersCount, 0);
    assert.equal(ada.netEligibleMinorByCurrency.NOK, undefined);
    assert.equal(ada.refundChargebackCount, 1);
    assert.equal(ada.displayName, null);
  });

  it("separates orders vs invoices and currencies", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          provider: "shopify",
          provider_order_id: "ord-a",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 10000,
          commission_minor: 1000,
          status: "earned",
          occurred_at: "2026-11-01T10:00:00.000Z",
        },
        {
          id: "e2",
          seller_membership_id: "m1",
          provider: "shopify",
          provider_order_id: "inv-1",
          event_kind: "subscription_invoice_paid",
          currency: "EUR",
          net_eligible_minor: 5000,
          commission_minor: 500,
          status: "earned",
          occurred_at: "2026-11-02T10:00:00.000Z",
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    const ada = r.rows.find((x) => x.sellerMembershipId === "m1")!;
    assert.equal(ada.confirmedOrdersCount, 1);
    assert.equal(ada.confirmedInvoicesCount, 1);
    assert.equal(ada.confirmedSalesCount, 2);
    assert.equal(ada.netEligibleMinorByCurrency.NOK, 10000);
    assert.equal(ada.netEligibleMinorByCurrency.EUR, 5000);
  });

  it("program availability stays populated when page is empty", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          provider: "shopify",
          provider_order_id: "ord-a",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 100,
          commission_minor: 10,
          status: "earned",
          occurred_at: "2026-11-01T00:00:00.000Z",
        },
      ],
      settlements: [],
      limit: 1,
      offset: 2,
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.availability, "populated");
    assert.equal(r.pageState, "page_empty");
    assert.equal(r.rows.length, 0);
    assert.equal(r.programTotals.confirmedOrdersCount, 1);
    assert.equal(r.pagination.totalSellers, 2);
  });

  it("surfaces orphan membership activity without hiding totals", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "orphan-1",
          provider: "shopify",
          provider_order_id: "ord-x",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 500,
          commission_minor: 50,
          status: "earned",
          occurred_at: "2026-11-05T00:00:00.000Z",
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.programTotals.orphanMembershipCount, 1);
    assert.equal(r.pagination.totalSellers, 3);
    const orphan = r.rows.find((x) => x.sellerMembershipId === "orphan-1")!;
    assert.equal(orphan.orphanMembership, true);
    assert.equal(orphan.confirmedOrdersCount, 1);
  });

  it("source freshness uses event time not generatedAt", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          provider: "shopify",
          provider_order_id: "ord-a",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 100,
          commission_minor: 10,
          status: "earned",
          occurred_at: "2026-11-15T12:00:00.000Z",
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.programTotals.sourceFreshnessOccurredAt, "2026-11-15T12:00:00.000Z");
    assert.notEqual(r.programTotals.sourceFreshnessOccurredAt, r.generatedAt);
  });

  it("maps RPC payload and forces displayName null", () => {
    const mapped = mapCompanySellerResultsFromRpc({
      ok: true,
      definition: "merchant_company_seller_results_v3",
      availability: "populated",
      page_state: "has_rows",
      program_id: "p1",
      period: { start_iso: null, end_iso: null },
      pagination: { limit: 10, offset: 0, total_sellers: 2 },
      program_totals: {
        total_sellers: 2,
        sellers_with_activity: 1,
        confirmed_orders_count: 1,
        confirmed_invoices_count: 0,
        confirmed_sales_count: 1,
        source_freshness_occurred_at: "2026-11-15T12:00:00.000Z",
      },
      rows: [
        {
          seller_membership_id: "m1",
          seller_user_id: "u1",
          display_name: "SHOULD_NOT_SURFACE",
          active_status: "active",
          confirmed_orders_count: 1,
          confirmed_invoices_count: 0,
          confirmed_sales_count: 1,
          eligible_orders_count: 1,
          eligible_invoices_count: 0,
          eligible_sales_count: 1,
          net_eligible_minor_by_currency: { NOK: 100 },
          commission_pending_minor_by_currency: {},
          commission_earned_minor_by_currency: {},
          commission_eligible_minor_by_currency: {},
          commission_settled_minor_by_currency: {},
          refund_chargeback_count: 0,
          refund_chargeback_minor_by_currency: {},
          source_occurred_at: "2026-11-15T12:00:00.000Z",
        },
      ],
      generated_at: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(mapped.definition, "merchant_company_seller_results_v3");
    assert.equal(mapped.rows[0]?.displayName, null);
    assert.equal(mapped.rows[0]?.confirmedOrdersCount, 1);
  });

  it("unavailable when core not ready", () => {
    const r = companySellerResultsUnavailable("merchant_ledger_core_pending");
    assert.equal(r.availability, "unavailable");
    assert.equal(r.pageState, "page_empty");
  });
});
