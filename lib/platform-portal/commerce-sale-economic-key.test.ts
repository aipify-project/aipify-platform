import assert from "node:assert/strict";
import {
  commerceSaleEconomicKey,
  commerceSaleEconomicRank,
  extractCommerceEconomicRefs,
} from "./commerce-sale-economic-key";
import {
  buildDailyCommerceMetrics,
  isExcludedCommerceSale,
} from "./daily-commerce-metrics";
import { buildPlatformSalesList } from "./platform-sales-list";
import { buildCommerceFinanceReadModel } from "./commerce-finance-honesty";

{
  const refs = extractCommerceEconomicRefs({
    id: "cs_live_abc",
    object: "checkout.session",
    invoice: "in_1UhA4YJYPkrdM68V13P7M7DG",
    subscription: "sub_1UhA4wJYPkrdM68Vkqk3ncS5",
    payment_intent: "pi_test",
  });
  assert.equal(refs.invoiceRef, "in_1UhA4YJYPkrdM68V13P7M7DG");
  assert.equal(refs.checkoutSessionId, "cs_live_abc");
  assert.equal(commerceSaleEconomicKey(refs), "invoice:in_1UhA4YJYPkrdM68V13P7M7DG");
  assert.equal(commerceSaleEconomicRank(refs), 0);
}

{
  // checkout + invoice events for same payment must count once
  const checkout = {
    organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
    amountMajor: 499,
    currency: "NOK",
    createdAtIso: "2026-11-29T19:46:00.000Z",
    providerEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
    checkoutSessionId: "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
    subscriptionId: "sub_1UhA4wJYPkrdM68Vkqk3ncS5",
  };
  const invoice = {
    organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
    amountMajor: 499,
    currency: "NOK",
    createdAtIso: "2026-11-29T19:47:00.000Z",
    providerEventId: "evt_invoice_paid_same_money",
    invoiceRef: "in_1UhA4YJYPkrdM68V13P7M7DG",
    checkoutSessionId: "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
    subscriptionId: "sub_1UhA4wJYPkrdM68Vkqk3ncS5",
  };
  // Same checkout session → one economic sale even before invoice id arrives on both
  const sameCheckoutKey = commerceSaleEconomicKey({
    providerEventId: checkout.providerEventId,
    checkoutSessionId: checkout.checkoutSessionId,
  });
  const invoiceAlsoCheckout = commerceSaleEconomicKey({
    providerEventId: invoice.providerEventId,
    invoiceRef: invoice.invoiceRef,
    checkoutSessionId: invoice.checkoutSessionId,
  });
  assert.equal(sameCheckoutKey, "checkout:cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz");
  assert.equal(invoiceAlsoCheckout, "invoice:in_1UhA4YJYPkrdM68V13P7M7DG");

  // Prefer invoice key when both rows share checkout — list collapses by strongest available key per row.
  // When keys differ (invoice vs checkout), callers must share invoice/checkout on both rows.
  const list = buildPlatformSalesList({
    sales: [
      checkout,
      {
        ...invoice,
        // share checkout so economic key matches if invoice missing on first; use invoice on both
        invoiceRef: "in_1UhA4YJYPkrdM68V13P7M7DG",
      },
      {
        ...checkout,
        invoiceRef: "in_1UhA4YJYPkrdM68V13P7M7DG",
      },
    ],
  });
  assert.equal(list.total, 1);
  assert.equal(list.grossByCurrency.NOK, 499);
  assert.equal(list.rows[0]?.invoiceRef, "in_1UhA4YJYPkrdM68V13P7M7DG");
}

{
  assert.equal(
    isExcludedCommerceSale({
      organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
      providerEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
    }),
    false,
  );
  assert.equal(
    isExcludedCommerceSale({
      organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
      providerEventId: "71e683ce-e794-490b-baf4-0d8e9fcc83f9",
    }),
    true,
  );
}

{
  const now = new Date("2026-11-29T20:00:00+01:00");
  const metrics = buildDailyCommerceMetrics({
    now,
    sales: [
      {
        organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
        amountMajor: 499,
        currency: "NOK",
        createdAtIso: "2026-11-29T19:46:00+01:00",
        providerEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
        checkoutSessionId: "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
      },
      {
        organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
        amountMajor: 499,
        currency: "NOK",
        createdAtIso: "2026-11-29T19:47:00+01:00",
        providerEventId: "evt_invoice_dup",
        checkoutSessionId: "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
        invoiceRef: "in_1UhA4YJYPkrdM68V13P7M7DG",
      },
    ],
    newOrgs: [],
  });
  assert.equal(metrics.todaysSalesCount.state === "value" ? metrics.todaysSalesCount.value : -1, 1);
  assert.equal(
    metrics.todaysSalesGrossDisplay.state === "value" ? metrics.todaysSalesGrossDisplay.value : -1,
    499,
  );
  assert.equal(metrics.recentSales.length, 1);
  assert.equal(metrics.recentSales[0]?.providerEventId, "evt_invoice_dup");
}

{
  const finance = buildCommerceFinanceReadModel({
    grossCollectedByCurrency: { NOK: 499 },
  });
  assert.equal(finance.grossCollectedByCurrency.state, "value");
  assert.equal(finance.vatByCurrency.state, "unavailable");
  assert.equal(finance.stripeFeesByCurrency.state, "unavailable");
  assert.equal(finance.mrrByCurrency.state, "unavailable");
  assert.match(finance.mrrDefinition, /annual divided by 12/i);
}

console.log("commerce-sale-economic-key.test.ts: OK");
