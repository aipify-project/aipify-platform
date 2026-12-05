import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePaymentOperationsCenter } from "./parse";
import {
  isPhase265SyntheticAlert,
  isPhase265SyntheticSettlement,
  PHASE265_SYNTHETIC_ALERT_IDS,
  PHASE265_SYNTHETIC_SETTLEMENT_IDS,
  PHASE265_SYNTHETIC_SETTLEMENT_REFERENCES,
} from "./synthetic-seed-exclusion";

describe("phase265 synthetic seed exclusion", () => {
  it("matches Production settlement and alert primary keys", () => {
    assert.equal(PHASE265_SYNTHETIC_SETTLEMENT_IDS.length, 6);
    assert.equal(PHASE265_SYNTHETIC_ALERT_IDS.length, 4);
    assert.equal(
      isPhase265SyntheticSettlement({ id: PHASE265_SYNTHETIC_SETTLEMENT_IDS[0] }),
      true,
    );
    assert.equal(
      isPhase265SyntheticSettlement({ reference: "KLARNA-SETTLE-TODAY" }),
      true,
    );
    assert.equal(
      isPhase265SyntheticSettlement({ id: "00000000-0000-0000-0000-000000000001" }),
      false,
    );
    assert.equal(isPhase265SyntheticAlert({ id: PHASE265_SYNTHETIC_ALERT_IDS[0] }), true);
    assert.equal(isPhase265SyntheticAlert({ title: "Stripe operational" }), true);
    assert.equal(isPhase265SyntheticAlert({ title: "Real alert" }), false);
  });

  it("strips synthetic rows from payment operations parse", () => {
    const parsed = parsePaymentOperationsCenter({
      principle: "test",
      founding_principle: "test",
      summary: {
        active_payment_providers: 1,
        countries_supported: 1,
        pending_provider_setups: 0,
        enterprise_invoice_customers: 0,
        monthly_transaction_volume: 0,
        monthly_transaction_currency: "NOK",
        failed_payment_events: 0,
      },
      providers: [],
      settlements: {
        today: [
          {
            id: PHASE265_SYNTHETIC_SETTLEMENT_IDS[3],
            provider_key: "klarna",
            amount: 45200,
            currency: "NOK",
            status: "pending",
            reference: PHASE265_SYNTHETIC_SETTLEMENT_REFERENCES[1],
          },
        ],
        pending: [
          {
            id: PHASE265_SYNTHETIC_SETTLEMENT_IDS[2],
            provider_key: "dnb",
            amount: 95000,
            currency: "NOK",
            status: "pending",
            reference: "DNB-SETTLE-TODAY",
          },
          {
            id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            provider_key: "stripe",
            amount: 10,
            currency: "NOK",
            status: "pending",
            reference: "REAL-SETTLE",
          },
        ],
        failed: [],
      },
      regional_coverage: {},
      alerts: [
        {
          id: PHASE265_SYNTHETIC_ALERT_IDS[0],
          provider_key: "klarna",
          severity: "warning",
          alert_type: "settlement_delay",
          title: "Klarna settlement delay",
          summary: "seed",
          created_at: "2026-06-15T11:13:26Z",
        },
        {
          id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          provider_key: "stripe",
          severity: "critical",
          alert_type: "provider_outage",
          title: "Live outage",
          summary: "real",
          created_at: "2026-12-05T00:00:00Z",
        },
      ],
      audit: [],
    });

    assert.ok(parsed);
    assert.equal(parsed.settlements.today.length, 0);
    assert.equal(parsed.settlements.pending.length, 1);
    assert.equal(parsed.settlements.pending[0].reference, "REAL-SETTLE");
    assert.equal(parsed.alerts.length, 1);
    assert.equal(parsed.alerts[0].title, "Live outage");
  });
});
