import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPANY_SELLER_RESULTS_DEFINITION,
  COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256,
  COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256,
  aggregateCompanySellerResults,
  companySellerResultsUnavailable,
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

describe("company-seller-results-contract v2", () => {
  it("uses v2 definition and rejects personal overview identity", () => {
    assert.equal(COMPANY_SELLER_RESULTS_DEFINITION, "merchant_company_seller_results_v2");
    assert.equal(
      COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256,
      "c938ce7cb1309d431fd85f06a10dc004eaf8b81bf08f2f52274e0d6bbd7771ac",
    );
  });

  it("blocks payable after later chargeback (Integrity V2 predicate)", () => {
    const paid = {
      id: "e1",
      seller_membership_id: "m1",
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
  });

  it("separates orders vs invoices and keeps currencies separate", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          provider_order_id: "ord-a",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 10000,
          commission_minor: 1000,
          status: "earned",
          occurred_at: "2026-11-01T10:00:00.000Z",
          actively_reserved: false,
        },
        {
          id: "e2",
          seller_membership_id: "m1",
          provider_order_id: "inv-1",
          event_kind: "subscription_invoice_paid",
          currency: "EUR",
          net_eligible_minor: 5000,
          commission_minor: 500,
          status: "earned",
          occurred_at: "2026-11-02T10:00:00.000Z",
          actively_reserved: false,
        },
        {
          id: "e3",
          seller_membership_id: "m1",
          provider_order_id: "ord-a",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 10000,
          commission_minor: 1000,
          status: "earned",
          occurred_at: "2026-11-01T11:00:00.000Z",
          actively_reserved: false,
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    const ada = r.rows.find((x) => x.sellerMembershipId === "m1")!;
    assert.equal(ada.verifiedOrdersCount, 1);
    assert.equal(ada.verifiedInvoicesCount, 1);
    assert.equal(ada.verifiedSalesCount, 2);
    assert.equal(ada.netEligibleMinorByCurrency.NOK, 20000);
    assert.equal(ada.netEligibleMinorByCurrency.EUR, 5000);
    assert.equal(ada.commissionEligibleMinorByCurrency.NOK, 2000);
  });

  it("excludes blocked payables from netEligible and eligible commission", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m2",
          provider_order_id: "ord-b",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 2000,
          commission_minor: 200,
          status: "earned",
          occurred_at: "2026-11-03T10:00:00.000Z",
        },
        {
          id: "e2",
          seller_membership_id: "m2",
          provider_order_id: "ord-b",
          event_kind: "order_refunded",
          currency: "NOK",
          net_eligible_minor: 2000,
          commission_minor: 0,
          status: "reversed",
          occurred_at: "2026-11-04T10:00:00.000Z",
        },
      ],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    const bo = r.rows.find((x) => x.sellerMembershipId === "m2")!;
    assert.equal(bo.verifiedOrdersCount, 0);
    assert.equal(bo.netEligibleMinorByCurrency.NOK, undefined);
    assert.equal(bo.commissionEligibleMinorByCurrency.NOK, undefined);
    assert.equal(bo.refundChargebackCount, 1);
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
    assert.equal(r.programTotals.verifiedOrdersCount, 1);
    assert.equal(r.programTotals.totalSellers, 2);
    assert.equal(r.pagination.totalSellers, 2);
  });

  it("sourceFreshnessAt comes from ledger timestamps not generatedAt", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: members,
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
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
    assert.equal(r.programTotals.sourceFreshnessAt, "2026-11-15T12:00:00.000Z");
    assert.notEqual(r.programTotals.sourceFreshnessAt, r.generatedAt);
  });

  it("unavailable when core not ready", () => {
    const r = companySellerResultsUnavailable("merchant_ledger_core_pending");
    assert.equal(r.availability, "unavailable");
    assert.equal(r.pageState, "page_empty");
  });

  it("maps RPC snake_case payload to camelCase contract", () => {
    const mapped = mapCompanySellerResultsFromRpc({
      ok: true,
      definition: "merchant_company_seller_results_v2",
      availability: "populated",
      page_state: "has_rows",
      program_id: "p1",
      program_key: "tenant_commercial",
      period: { start_iso: "2026-11-01T00:00:00.000Z", end_iso: null },
      pagination: { limit: 10, offset: 0, total_sellers: 50 },
      program_totals: {
        total_sellers: 50,
        sellers_with_activity: 3,
        verified_orders_count: 2,
        verified_invoices_count: 1,
        verified_sales_count: 3,
        net_eligible_minor_by_currency: { NOK: 10000 },
        commission_eligible_minor_by_currency: { NOK: 1000 },
        refund_chargeback_count: 1,
        source_freshness_at: "2026-11-14T12:00:00.000Z",
      },
      rows: [
        {
          seller_membership_id: "m1",
          seller_user_id: "u1",
          display_name: null,
          active_status: "active",
          verified_orders_count: 1,
          verified_invoices_count: 1,
          verified_sales_count: 2,
          net_eligible_minor_by_currency: { NOK: 10000, EUR: 5000 },
          commission_pending_minor_by_currency: {},
          commission_earned_minor_by_currency: { NOK: 1000 },
          commission_eligible_minor_by_currency: { NOK: 1000 },
          commission_settled_minor_by_currency: {},
          refund_chargeback_count: 0,
          refund_chargeback_minor_by_currency: {},
          source_updated_at: "2026-11-11T12:00:00.000Z",
        },
      ],
      generated_at: "2026-12-05T00:00:00.000Z",
      money_transfer: false,
      not_personal_seller_overview: true,
    });
    assert.equal(mapped.ok, true);
    assert.equal(mapped.definition, "merchant_company_seller_results_v2");
    assert.equal(mapped.pageState, "has_rows");
    assert.equal(mapped.pagination.totalSellers, 50);
    assert.equal(mapped.programTotals.verifiedOrdersCount, 2);
    assert.equal(mapped.programTotals.sourceFreshnessAt, "2026-11-14T12:00:00.000Z");
    assert.equal(mapped.rows[0]?.verifiedInvoicesCount, 1);
    assert.equal(mapped.rows[0]?.netEligibleMinorByCurrency.EUR, 5000);
  });

  it("seals V2 candidate sha constant length", () => {
    assert.equal(COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256.length, 64);
    assert.match(COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256, /^[a-f0-9]{64}$/);
  });
});
