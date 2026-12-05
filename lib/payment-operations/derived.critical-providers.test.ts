import assert from "node:assert/strict";
import { computeExecutiveSummary } from "./derived";
import type { PaymentOperationsCenter, PaymentOperationsProvider } from "./types";

function provider(
  partial: Partial<PaymentOperationsProvider> & Pick<PaymentOperationsProvider, "provider_key">,
): PaymentOperationsProvider {
  return {
    name: partial.provider_key,
    status: "pending_setup",
    mode: "test",
    enabled: false,
    regions: ["nordics"],
    capabilities: [],
    webhook_status: "not_configured",
    environment: "sandbox",
    api_status: "not_connected",
    last_synchronization: null,
    api_key_status: "missing",
    settlement_status: "pending_setup",
    operational_capabilities: [],
    supported_currencies: ["NOK"],
    supported_countries: ["NO"],
    ...partial,
  };
}

const center: PaymentOperationsCenter = {
  principle: "test",
  founding_principle: "test",
  summary: {
    active_payment_providers: 0,
    countries_supported: 1,
    pending_provider_setups: 3,
    enterprise_invoice_customers: 0,
    monthly_transaction_volume: 0,
    monthly_transaction_currency: "NOK",
    failed_payment_events: 0,
  },
  providers: [
    provider({
      provider_key: "stripe",
      api_status: "connected",
      last_synchronization: "2026-07-16T19:28:23.852Z",
    }),
    provider({ provider_key: "vipps" }),
    provider({ provider_key: "klarna" }),
  ],
  settlements: { today: [], pending: [], failed: [] },
  regional_coverage: {
    nordics: { providers: ["stripe", "vipps", "klarna"], ready: false },
    europe: { providers: [], ready: false },
    north_america: { providers: [], ready: false },
    asia_pacific: { providers: [], ready: false },
    enterprise: { providers: [], ready: false },
  },
  alerts: [],
  audit: [],
};

{
  const summary = computeExecutiveSummary(center);
  assert.equal(summary.critical_provider_status, "inactive");
  assert.notEqual(summary.critical_provider_status, "operational");
  assert.equal(summary.health_label, "attention");
  console.log("derived.critical-providers.test.ts: inactive ok");
}
