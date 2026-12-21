import assert from "node:assert/strict";
import test from "node:test";
import {
  loadCspPartnerCustomers,
  loadCspSaleBillingIntervalsById,
  overlayCspSaleBillingIntervals,
  type CspListClient,
  type CspListQuery,
} from "./partner-scoped-read";

function fakeClient(
  tables: Record<string, Array<Record<string, unknown>>>,
  options?: { missingBillingInterval?: boolean },
): CspListClient {
  return {
    from(table: string) {
      let current = [...(tables[table] ?? [])];
      let selected = "";
      const query: CspListQuery = {
        select(columns: string) {
          selected = columns;
          return query;
        },
        eq(column, value) {
          current = current.filter((row) => row[column] === value);
          return query;
        },
        in(column, values) {
          current = current.filter((row) => values.includes(String(row[column])));
          return query;
        },
        order() {
          return query;
        },
        limit(count) {
          current = current.slice(0, count);
          return query;
        },
        then(resolve, reject) {
          if (options?.missingBillingInterval && /\bbilling_interval\b/.test(selected)) {
            return Promise.resolve({
              data: null,
              error: { code: "42703", message: "column csp_qualified_sales.billing_interval does not exist" },
            }).then(resolve, reject);
          }
          return Promise.resolve({ data: current, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

test("customers reader returns Core billing_interval when the column exists", async () => {
  const client = fakeClient({
    csp_qualified_sales: [
      {
        id: "s1",
        partner_id: "p1",
        product_id: "prod-web",
        status: "earned",
        attributed_at: "2026-12-01T00:00:00Z",
        first_confirmed_at: "2026-12-02T00:00:00Z",
        paid_periods_count: 1,
        snapshot_amount: 100,
        snapshot_currency: "NOK",
        billing_interval: "annual",
        created_at: "2026-12-02T00:00:00Z",
        customer_org_id: "secret-org",
      },
    ],
    csp_sales_products: [{ id: "prod-web", product_key: "kompis_web" }],
  });
  const rows = await loadCspPartnerCustomers(client, "p1");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].billing_interval, "annual");
  assert.equal(rows[0].product_key, "kompis_web");
  assert.equal("customer_org_id" in rows[0], false);
});

test("customers reader stays available when Core has not stored billing_interval", async () => {
  const client = fakeClient(
    {
      csp_qualified_sales: [
        {
          id: "s1",
          partner_id: "p1",
          product_id: "prod-web",
          status: "registered_awaiting_second_payment",
          attributed_at: "2026-12-01T00:00:00Z",
          first_confirmed_at: "2026-12-02T00:00:00Z",
          paid_periods_count: 1,
          snapshot_amount: 100,
          snapshot_currency: "NOK",
          created_at: "2026-12-02T00:00:00Z",
        },
      ],
      csp_sales_products: [{ id: "prod-web", product_key: "kompis_web" }],
    },
    { missingBillingInterval: true },
  );
  const rows = await loadCspPartnerCustomers(client, "p1");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].billing_interval, null);
  assert.equal(rows[0].status, "registered_awaiting_second_payment");
});

test("sale interval overlay uses Core values and does not invent a missing interval", async () => {
  const client = fakeClient({
    csp_qualified_sales: [
      { id: "s1", partner_id: "p1", billing_interval: "annual" },
      { id: "s2", partner_id: "p1", billing_interval: null },
      { id: "s9", partner_id: "p2", billing_interval: "monthly" },
    ],
  });
  const intervals = await loadCspSaleBillingIntervalsById(client, "p1", ["s1", "s2", "s3", "s9"]);
  assert.equal(intervals.has("s9"), false);
  assert.equal(intervals.get("s1"), "annual");
  assert.equal(intervals.has("s2"), false);

  const overlaid = overlayCspSaleBillingIntervals(
    {
      found: true,
      scope: "partner",
      sales: [
        { id: "s1", product_key: "kompis_web", status: "earned" },
        { id: "s2", product_key: "kompis_bedrift", status: "registered_awaiting_second_payment" },
      ],
    },
    intervals,
  ) as { sales: Array<Record<string, unknown>> };

  assert.equal(overlaid.sales[0].billing_interval, "annual");
  assert.equal("billing_interval" in overlaid.sales[1], false);
});

test("missing interval column leaves the authorized sales list unchanged", async () => {
  const client = fakeClient(
    { csp_qualified_sales: [{ id: "s1", partner_id: "p1", billing_interval: "annual" }] },
    { missingBillingInterval: true },
  );
  const intervals = await loadCspSaleBillingIntervalsById(client, "p1", ["s1"]);
  assert.equal(intervals.size, 0);
  const original = { found: true, sales: [{ id: "s1", status: "earned" }] };
  assert.deepEqual(overlayCspSaleBillingIntervals(original, intervals), original);
});
