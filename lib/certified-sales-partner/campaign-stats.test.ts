import assert from "node:assert/strict";
import test from "node:test";
import {
  campaignConversion,
  loadOwnCampaignStats,
  parseCampaignStatsPeriod,
  type CampaignStatsClient,
} from "./campaign-stats";

test("conversion is not calculable when the denominator is zero or unknown", () => {
  assert.deepEqual(campaignConversion(1, 0), {
    numerator: 1,
    denominator: 0,
    rate: null,
    calculable: false,
  });
  assert.equal(campaignConversion(null, 4).calculable, false);
  assert.equal(campaignConversion(1, 4).rate, 25);
});

function fakeClient(tables: Record<string, Array<Record<string, unknown>> | { error: string }>): CampaignStatsClient {
  return {
    from(table: string) {
      const source = tables[table];
      const query = {
        select() {
          return query;
        },
        eq() {
          return query;
        },
        in() {
          return query;
        },
        limit() {
          return query;
        },
        then(resolve: (value: { data: unknown; error: unknown }) => unknown) {
          if (!source || "error" in source) {
            return Promise.resolve(resolve({ data: null, error: source && "error" in source ? source.error : "missing" }));
          }
          return Promise.resolve(resolve({ data: source, error: null }));
        },
      };
      return query as CampaignStatsClient["from"] extends (table: string) => infer Q ? Q : never;
    },
  };
}

test("measured zero stays zero and failed reads stay unavailable", async () => {
  const ok = await loadOwnCampaignStats(
    fakeClient({
      csp_attribution_links: [
        { id: "l1", partner_id: "p1", code: "csp-abcdefghijkl", channel_origin: "other", active: true },
      ],
      csp_attribution_events: [{ link_id: "l1", event_type: "click" }],
      csp_attributed_registrations: [],
      csp_qualified_sales: [],
      csp_commission_ledger: [],
    }),
    "p1",
  );
  assert.equal(ok?.clicks, 1);
  assert.equal(ok?.registrations, 0);
  assert.equal(ok?.paidSales, 0);
  assert.deepEqual(ok?.earnedCommissionByCurrency, {});
  assert.equal(ok?.registrationConversion.calculable, true);
  assert.equal(ok?.registrationConversion.rate, 0);

  const failed = await loadOwnCampaignStats(
    fakeClient({
      csp_attribution_links: { error: "read_failed" },
    }),
    "p1",
  );
  assert.equal(failed, null);
});

test("period filters use stored event dates and missing dates stay out of range", async () => {
  assert.equal(parseCampaignStatsPeriod({ dateFrom: "22-12-2026" }).ok, false);
  assert.equal(parseCampaignStatsPeriod({ dateFrom: "2026-12-22", dateTo: "2026-12-01" }).ok, false);
  const parsed = parseCampaignStatsPeriod({ dateFrom: "2026-12-20", dateTo: "2026-12-22" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const stats = await loadOwnCampaignStats(
    fakeClient({
      csp_attribution_links: [
        {
          id: "l1",
          partner_id: "p1",
          code: "csp-abcdefghijkl",
          channel_origin: "other",
          product_id: "prod-web",
          active: true,
        },
      ],
      csp_sales_products: [{ id: "prod-web", product_key: "kompis_web" }],
      csp_attribution_events: [
        { link_id: "l1", event_type: "click", occurred_at: "2026-12-21T10:00:00.000Z" },
        { link_id: "l1", event_type: "click", occurred_at: "2026-12-01T10:00:00.000Z" },
        { link_id: "l1", event_type: "click" },
      ],
      csp_attributed_registrations: [
        {
          id: "r1",
          partner_id: "p1",
          link_id: "l1",
          customer_org_id: "org-1",
          registered_at: "2026-12-21T11:00:00.000Z",
        },
        {
          id: "r2",
          partner_id: "p1",
          link_id: "l1",
          customer_org_id: "org-2",
          attributed_at: "2026-12-21T11:00:00.000Z",
        },
      ],
      csp_qualified_sales: [
        {
          id: "s1",
          partner_id: "p1",
          customer_org_id: "org-1",
          product_id: "prod-web",
          status: "paid",
          paid_periods_count: 1,
          attributed_at: "2026-12-21T12:00:00.000Z",
          first_confirmed_at: "2026-12-21T12:00:00.000Z",
        },
      ],
      csp_commission_ledger: [
        {
          partner_id: "p1",
          qualified_sale_id: "s1",
          entry_type: "earned",
          amount: 10,
          currency: "NOK",
          created_at: "2026-12-21T13:00:00.000Z",
        },
      ],
    }),
    "p1",
    parsed.period,
  );
  assert.equal(stats?.clicks, 1);
  assert.equal(stats?.registrations, 1);
  assert.equal(stats?.paidSales, 1);
  assert.deepEqual(stats?.earnedCommissionByCurrency, { NOK: 10 });
});

test("product-scoped stats stay unavailable while stored product identity is missing", async () => {
  const parsed = parseCampaignStatsPeriod({ productKey: "kompis_web" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const stats = await loadOwnCampaignStats(
    fakeClient({
      csp_attribution_links: [
        { id: "l1", partner_id: "p1", code: "csp-abcdefghijkl", channel_origin: "other", active: true },
      ],
      csp_attribution_events: [{ link_id: "l1", event_type: "click" }],
      csp_attributed_registrations: [],
      csp_qualified_sales: [],
      csp_commission_ledger: [],
    }),
    "p1",
    parsed.period,
  );
  assert.equal(stats?.clicks, null);
  assert.equal(stats?.registrations, null);
  assert.equal(stats?.paidSales, null);
  assert.equal(stats?.earnedCommissionByCurrency, null);
});
