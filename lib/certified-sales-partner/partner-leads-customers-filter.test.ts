import assert from "node:assert/strict";
import test from "node:test";
import {
  filterCspCustomerRows,
  filterCspLeadRows,
  deriveCspReferralWindowStatus,
  parseCspAttributedCustomerRows,
  parseCspCustomerRows,
  parseCspLeadRows,
  cspRowLocalDate,
  uniqueCspCurrencies,
  uniqueCspProductKeys,
} from "./partner-leads-customers";

test("lead and customer product filters keep unmatched rows out without inventing products", () => {
  const leads = parseCspLeadRows({
    leads: [
      { id: "l1", product_key: "kompis_web", sale_status: "earned" },
      { id: "l2", product_key: "kompis_bedrift" },
      { id: "l3" },
    ],
  });
  assert.deepEqual(uniqueCspProductKeys(leads), ["kompis_bedrift", "kompis_web"]);
  assert.equal(filterCspLeadRows(leads, { productKey: "kompis_web" }).length, 1);
  assert.equal(filterCspLeadRows(leads, { productKey: "all" }).length, 3);

  const customers = parseCspCustomerRows({
    customers: [
      { id: "c1", product_key: "kompis_web", status: "earned" },
      { id: "c2", product_key: "sales_partner", status: "paid" },
    ],
  });
  assert.equal(filterCspCustomerRows(customers, { productKey: "sales_partner" })[0]?.id, "c2");
  assert.equal(filterCspCustomerRows(customers, { productKey: "kompis_bedrift" }).length, 0);
});

test("date and currency filters keep missing values out without inventing rows", () => {
  const leads = parseCspLeadRows({
    leads: [
      { id: "l1", registered_at: "2026-12-20T12:00:00.000Z", product_key: "kompis_web" },
      { id: "l2", registered_at: "2026-12-10T12:00:00.000Z", product_key: "kompis_web" },
      { id: "l3", product_key: "kompis_web", attributed_at: "2026-12-20T12:00:00.000Z" },
    ],
  });
  assert.equal(cspRowLocalDate("2026-12-20T23:30:00.000Z", "Europe/Oslo"), "2026-12-21");
  assert.equal(cspRowLocalDate("2026-12-20T23:30:00.000Z", "America/Los_Angeles"), "2026-12-20");
  const newer = cspRowLocalDate("2026-12-20T12:00:00.000Z");
  const older = cspRowLocalDate("2026-12-10T12:00:00.000Z");
  assert.ok(newer && older);
  assert.equal(filterCspLeadRows(leads, { dateFrom: newer }).length, 1);
  assert.equal(filterCspLeadRows(leads, { dateTo: older })[0]?.id, "l2");
  assert.equal(filterCspLeadRows(leads, { dateFrom: newer }).some((row) => row.id === "l3"), false);
  assert.equal(filterCspLeadRows(leads, {}).some((row) => row.id === "l3"), true);

  const customers = parseCspCustomerRows({
    customers: [
      { id: "c1", snapshot_currency: "NOK", first_confirmed_at: "2026-12-20T10:00:00.000Z" },
      { id: "c2", snapshot_currency: "EUR", first_confirmed_at: "2026-12-20T10:00:00.000Z" },
      { id: "c3", first_confirmed_at: "2026-12-20T10:00:00.000Z" },
    ],
  });
  assert.deepEqual(uniqueCspCurrencies(customers), ["EUR", "NOK"]);
  assert.equal(filterCspCustomerRows(customers, { currency: "NOK" })[0]?.id, "c1");
  const nextDay = cspRowLocalDate("2026-12-21T12:00:00.000Z");
  assert.ok(nextDay);
  assert.equal(filterCspCustomerRows(customers, { dateFrom: nextDay }).length, 0);
});

test("attributed customer portfolio keeps referral-window status without private organisation data", () => {
  const rows = parseCspAttributedCustomerRows({
    attributed_customers: [
      {
        id: "a1",
        attributed_at: "2026-12-01T00:00:00.000Z",
        window_expires_at: "2026-12-31T00:00:00.000Z",
        customer_org_id: "should-not-be-read",
      },
      {
        id: "a2",
        window_expires_at: "2026-11-01T00:00:00.000Z",
        sale_status: "earned",
        product_key: "kompis_web",
      },
    ],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.id, "a1");
  assert.equal("customerOrgId" in (rows[0] ?? {}), false);
  const now = new Date("2026-12-21T00:00:00.000Z");
  assert.equal(deriveCspReferralWindowStatus(rows[0]?.windowExpiresAt ?? null, now), "open");
  assert.equal(deriveCspReferralWindowStatus(rows[1]?.windowExpiresAt ?? null, now), "expired");
  assert.equal(deriveCspReferralWindowStatus(null, now), "unknown");
});
