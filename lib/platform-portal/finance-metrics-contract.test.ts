import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatCurrencyMapDisplay,
  inferStoredInvoiceEconomicClass,
  parsePlatformFinanceInvoiceRegisterPayload,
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

test("invoice register parses verified cash and classifies placeholder heuristic", () => {
  const parsed = parsePlatformFinanceInvoiceRegisterPayload({
    definition_version: "finance_invoice_register_v1_20261205",
    verified_cash_only: true,
    state: "value",
    rows: [
      {
        row_id: "evt:in_1",
        source: "stripe_payment_event_projection",
        document_number: "in_1UhA4YJYPkrdM68V13P7M7DG",
        status: "paid",
        currency: "nok",
        amount_major: 499,
        organization_id: "org-1",
        record_class: "verified_stripe_cash",
        stripe_invoice_id: "in_1UhA4YJYPkrdM68V13P7M7DG",
        provider_event_id: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
      },
    ],
  });
  assert.equal(parsed.state, "value");
  assert.equal(parsed.rows[0]?.currency, "NOK");
  assert.equal(parsed.rows[0]?.amountMajor, 499);
  assert.equal(parsed.rows[0]?.recordClass, "verified_stripe_cash");
  assert.equal(
    inferStoredInvoiceEconomicClass({
      kidNumber: "KID-PLACEHOLDER-000001",
      providerPaymentId: null,
    }),
    "manual_lifetime_placeholder",
  );
});
