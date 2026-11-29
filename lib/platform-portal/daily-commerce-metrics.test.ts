import assert from "node:assert/strict";
import {
  buildDailyCommerceMetrics,
  europeOsloDayBounds,
  extractCheckoutAmountMajor,
  isExcludedCommerceOrg,
} from "./daily-commerce-metrics";

const noonOsloApprox = new Date("2026-11-29T12:00:00+01:00");

{
  const bounds = europeOsloDayBounds(noonOsloApprox);
  assert.ok(bounds.start.getTime() < noonOsloApprox.getTime());
  assert.ok(bounds.end.getTime() > noonOsloApprox.getTime());
}

assert.equal(isExcludedCommerceOrg("32d748eb-9a66-4174-a416-18a813610d3e"), true);
assert.equal(isExcludedCommerceOrg("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"), false);

{
  const extracted = extractCheckoutAmountMajor({
    amount_total: 49900,
    currency: "nok",
    metadata: { aipify_org_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" },
  });
  assert.equal(extracted.amountMajor, 499);
  assert.equal(extracted.currency, "NOK");
}

{
  const metrics = buildDailyCommerceMetrics({
    now: noonOsloApprox,
    sales: [
      {
        organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        amountMajor: 499,
        currency: "NOK",
        createdAtIso: "2026-11-29T11:00:00+01:00",
        providerEventId: "evt_a",
      },
      {
        organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
        amountMajor: 499,
        currency: "NOK",
        createdAtIso: "2026-11-29T16:31:00+01:00",
        providerEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
      },
    ],
    newOrgs: [
      {
        organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        createdAtIso: "2026-11-29T10:00:00+01:00",
      },
      {
        organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
        createdAtIso: "2026-11-29T09:00:00+01:00",
      },
    ],
  });
  assert.equal(metrics.todaysSalesCount.state, "value");
  assert.equal(metrics.todaysSalesCount.state === "value" ? metrics.todaysSalesCount.value : -1, 1);
  assert.equal(metrics.todaysSalesCurrency, "NOK");
  assert.equal(
    metrics.todaysSalesGrossDisplay.state === "value" ? metrics.todaysSalesGrossDisplay.value : -1,
    499
  );
  assert.equal(metrics.todaysNewCustomers.state, "value");
  assert.equal(metrics.todaysNewCustomers.state === "value" ? metrics.todaysNewCustomers.value : -1, 1);
}

console.log("daily-commerce-metrics.test.ts: ok");
