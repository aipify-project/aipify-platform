import assert from "node:assert/strict";
import test from "node:test";
import { campaignConversion, loadOwnCampaignStats, type CampaignStatsClient } from "./campaign-stats";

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
