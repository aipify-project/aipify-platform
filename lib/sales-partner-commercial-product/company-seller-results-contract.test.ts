import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPANY_SELLER_RESULTS_DEFINITION,
  COMPANY_SELLER_RESULTS_RPC,
  aggregateCompanySellerResults,
  companySellerResultsUnavailable,
} from "./company-seller-results-contract";

describe("company-seller-results-contract", () => {
  it("uses company aggregate definition — not personal seller overview", () => {
    assert.equal(COMPANY_SELLER_RESULTS_DEFINITION, "merchant_company_seller_results_v1");
    assert.equal(
      COMPANY_SELLER_RESULTS_RPC,
      "list_sales_partner_merchant_company_seller_results",
    );
    assert.notEqual(COMPANY_SELLER_RESULTS_DEFINITION, "merchant_seller_overview_v1");
  });

  it("marks core not ready as unavailable — never invents rows", () => {
    const r = aggregateCompanySellerResults({
      coreReady: false,
      programId: "p1",
      memberships: [
        {
          membershipId: "m1",
          sellerUserId: "u1",
          displayName: "Ada",
          role: "seller",
          status: "active",
        },
      ],
      events: [],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.availability, "unavailable");
    assert.equal(r.rows.length, 0);
    assert.equal(r.ok, false);
  });

  it("verified zero sellers → empty_verified with count 0", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: [],
      events: [],
      settlements: [],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.availability, "empty_verified");
    assert.equal(r.pagination.totalSellers, 0);
    assert.deepEqual(r.rows, []);
  });

  it("aggregates multi-seller and keeps currencies separate", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: [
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
        {
          membershipId: "owner1",
          sellerUserId: "uo",
          displayName: "Owner",
          role: "owner",
          status: "active",
        },
      ],
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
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
          event_kind: "order_paid",
          currency: "EUR",
          net_eligible_minor: 5000,
          commission_minor: 500,
          status: "earned",
          occurred_at: "2026-11-02T10:00:00.000Z",
          actively_reserved: true,
        },
        {
          id: "e3",
          seller_membership_id: "m2",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 2000,
          commission_minor: 200,
          status: "registered",
          occurred_at: "2026-11-03T10:00:00.000Z",
        },
        {
          id: "e4",
          seller_membership_id: "m2",
          event_kind: "chargeback",
          currency: "NOK",
          net_eligible_minor: 2000,
          commission_minor: 0,
          status: "reversed",
          occurred_at: "2026-11-04T10:00:00.000Z",
        },
      ],
      settlements: [
        {
          id: "s1",
          seller_membership_id: "m1",
          currency: "NOK",
          amount_minor: 1000,
          status: "paid",
          created_at: "2026-11-10T10:00:00.000Z",
          confirmed_at: "2026-11-11T10:00:00.000Z",
        },
      ],
      generatedAt: "2026-12-05T00:00:00.000Z",
    });

    assert.equal(r.availability, "populated");
    assert.equal(r.pagination.totalSellers, 2);
    assert.equal(r.notPersonalSellerOverview, true);
    assert.equal(r.moneyTransfer, false);

    const ada = r.rows.find((x) => x.sellerMembershipId === "m1")!;
    const bo = r.rows.find((x) => x.sellerMembershipId === "m2")!;
    assert.equal(ada.verifiedSalesCount, 2);
    assert.equal(ada.netRevenueMinorByCurrency.NOK, 10000);
    assert.equal(ada.netRevenueMinorByCurrency.EUR, 5000);
    assert.equal(ada.commissionEarnedMinorByCurrency.NOK, 1000);
    assert.equal(ada.commissionEarnedMinorByCurrency.EUR, 500);
    assert.equal(ada.commissionEligibleMinorByCurrency.NOK, 1000);
    assert.equal(ada.commissionEligibleMinorByCurrency.EUR, undefined);
    assert.equal(ada.commissionSettledMinorByCurrency.NOK, 1000);

    assert.equal(bo.verifiedSalesCount, 1);
    assert.equal(bo.commissionPendingMinorByCurrency.NOK, 200);
    assert.equal(bo.refundChargebackCount, 1);
    assert.equal(bo.refundChargebackMinorByCurrency.NOK, 2000);
  });

  it("respects period boundaries and pagination", () => {
    const r = aggregateCompanySellerResults({
      coreReady: true,
      programId: "p1",
      memberships: [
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
      ],
      events: [
        {
          id: "e1",
          seller_membership_id: "m1",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 100,
          commission_minor: 10,
          status: "earned",
          occurred_at: "2026-10-01T00:00:00.000Z",
        },
        {
          id: "e2",
          seller_membership_id: "m1",
          event_kind: "order_paid",
          currency: "NOK",
          net_eligible_minor: 200,
          commission_minor: 20,
          status: "earned",
          occurred_at: "2026-11-15T00:00:00.000Z",
        },
      ],
      settlements: [],
      period: {
        startIso: "2026-11-01T00:00:00.000Z",
        endIso: "2026-11-30T23:59:59.999Z",
      },
      limit: 1,
      offset: 0,
      generatedAt: "2026-12-05T00:00:00.000Z",
    });
    assert.equal(r.rows.length, 1);
    assert.equal(r.pagination.totalSellers, 2);
    const ada = r.rows[0];
    assert.equal(ada.verifiedSalesCount, 1);
    assert.equal(ada.netRevenueMinorByCurrency.NOK, 200);
  });

  it("denies cross-tenant style unavailable helper", () => {
    const u = companySellerResultsUnavailable("forbidden");
    assert.equal(u.availability, "unavailable");
    assert.equal(u.rows.length, 0);
  });
});
