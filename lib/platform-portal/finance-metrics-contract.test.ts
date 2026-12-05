import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatCurrencyMapDisplay,
  parsePlatformFinanceMrrPayload,
  parsePlatformFinanceSeriesPayload,
  unavailableMrrPayload,
} from "./finance-metrics-contract";

test("parse MRR payload derives ARR and preserves empty verified value", () => {
  const parsed = parsePlatformFinanceMrrPayload({
    definition_version: "finance_metrics_v1_20261205",
    as_of: "2026-12-05T00:00:00Z",
    mrr_state: "value",
    mrr_reason: null,
    mrr_by_currency: {},
    arr_by_currency: {},
    eligible_subscription_count: 0,
  });
  assert.equal(parsed.mrrState, "value");
  assert.equal(parsed.coreContractMissing, false);
  assert.deepEqual(parsed.mrrByCurrency, {});
  assert.equal(
    formatCurrencyMapDisplay(parsed.mrrByCurrency, parsed.mrrState, "Unavailable", () => null),
    "0",
  );
});

test("parse MRR payload with NOK amount", () => {
  const parsed = parsePlatformFinanceMrrPayload({
    mrr_state: "value",
    mrr_by_currency: { NOK: 100 },
    arr_by_currency: {},
    eligible_subscription_count: 1,
  });
  assert.equal(parsed.arrByCurrency.NOK, 1200);
});

test("missing Core RPC → unavailable not zero", () => {
  const parsed = unavailableMrrPayload("recurring_subscription_mrr_feed_not_wired");
  assert.equal(parsed.mrrState, "unavailable");
  assert.equal(parsed.coreContractMissing, true);
  assert.equal(
    formatCurrencyMapDisplay(parsed.mrrByCurrency, parsed.mrrState, "Unavailable", () => "x"),
    "Unavailable",
  );
});

test("MRR series without snapshots stays unavailable", () => {
  const parsed = parsePlatformFinanceSeriesPayload({
    metric: "mrr",
    state: "unavailable",
    reason: "historical_mrr_snapshots_not_persisted",
    rows: [],
  });
  assert.equal(parsed.state, "unavailable");
  assert.equal(parsed.reason, "historical_mrr_snapshots_not_persisted");
});

test("cash series rows parse per currency", () => {
  const parsed = parsePlatformFinanceSeriesPayload({
    metric: "gross_collected_cash",
    state: "value",
    rows: [{ currency: "nok", bucket_start: "2026-11-01", value: 499, source: "payment_events" }],
  });
  assert.equal(parsed.state, "value");
  assert.equal(parsed.rows[0]?.currency, "NOK");
  assert.equal(parsed.rows[0]?.value, 499);
});
