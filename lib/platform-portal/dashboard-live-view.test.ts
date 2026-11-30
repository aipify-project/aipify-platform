import assert from "node:assert/strict";
import {
  healthyOrganizationRatio,
  readNonNegativeCount,
  toPlatformDashboardLiveView,
} from "./dashboard-live-view";

assert.deepEqual(readNonNegativeCount(0), { state: "value", value: 0 });
assert.deepEqual(readNonNegativeCount(4), { state: "value", value: 4 });
assert.deepEqual(readNonNegativeCount(null), { state: "unavailable" });
assert.deepEqual(readNonNegativeCount(undefined), { state: "unavailable" });
assert.deepEqual(readNonNegativeCount("0"), { state: "unavailable" });
assert.deepEqual(readNonNegativeCount(-1), { state: "unavailable" });
assert.deepEqual(readNonNegativeCount(Number.NaN), { state: "unavailable" });

assert.deepEqual(
  healthyOrganizationRatio({ state: "value", value: 0 }, { state: "value", value: 0 }),
  { state: "unavailable" },
);
assert.deepEqual(
  healthyOrganizationRatio({ state: "unavailable" }, { state: "value", value: 0 }),
  { state: "unavailable" },
);
assert.deepEqual(
  healthyOrganizationRatio({ state: "value", value: 4 }, { state: "value", value: 2 }),
  { state: "value", value: 50 },
);

const live = toPlatformDashboardLiveView({
  organizations_requiring_attention: 1,
  active_subscriptions: 1,
  open_support_workload: 0,
  checked_at: "2026-11-27T12:00:00.000Z",
  payment_status_summary: { active: 1, past_due: 0, trialing: 0 },
  customer_success_indicators: {
    organizations_total: 2,
    organizations_requiring_attention: 1,
    healthy_ratio_pct: 100,
  },
  marketplace_moderation: { pending_review: 7, published: 14 },
  support_inbox: { state: "value", open: 0, waiting: 0, resolved_or_closed: 4 },
});

assert.equal(live.organizationsTotal.state === "value" && live.organizationsTotal.value, 2);
assert.equal(live.supportOpen.state === "value" && live.supportOpen.value, 0);
assert.equal(live.supportResolved.state === "value" && live.supportResolved.value, 4);
assert.equal(live.supportCritical.state, "unavailable");
assert.equal(live.healthyRatioPct.state === "value" && live.healthyRatioPct.value, 50);
assert.equal(live.pastDue.state === "value" && live.pastDue.value, 0);
assert.equal(live.checkedAt, "2026-11-27T12:00:00.000Z");
assert.equal(live.todaysSalesCount.state, "unavailable");
assert.equal(live.todaysNewCustomers.state, "unavailable");

const withDaily = toPlatformDashboardLiveView({
  ...{
    organizations_requiring_attention: 0,
    active_subscriptions: 1,
    payment_status_summary: { past_due: 0 },
    customer_success_indicators: { organizations_total: 1 },
    marketplace_moderation: {},
    support_inbox: { state: "unavailable" },
  },
  daily_commerce: {
    todays_sales_count: { state: "value", value: 2 },
    todays_sales_gross: { state: "value", value: 998 },
    todays_sales_currency: "NOK",
    todays_new_customers: { state: "value", value: 1 },
    rolling_24h: {
      sales_count: { state: "value", value: 3 },
      sales_gross: { state: "value", value: 1497 },
      sales_currency: "NOK",
      new_customers: { state: "value", value: 2 },
      window_start: "2026-11-28T12:00:00.000Z",
      window_end: "2026-11-29T12:00:00.000Z",
    },
    recent_sales: [
      {
        provider_event_id: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
        organization_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        amount_major: 499,
        currency: "NOK",
        paid_at: "2026-11-29T15:31:00.000Z",
        product_key: "sales_partner",
        payment_status: "paid",
        provider: "stripe",
      },
    ],
  },
});
assert.equal(withDaily.todaysSalesCount.state === "value" && withDaily.todaysSalesCount.value, 2);
assert.equal(withDaily.todaysSalesGross.state === "value" && withDaily.todaysSalesGross.value, 998);
assert.equal(withDaily.todaysSalesCurrency, "NOK");
assert.equal(withDaily.todaysNewCustomers.state === "value" && withDaily.todaysNewCustomers.value, 1);
assert.equal(
  withDaily.rolling24hSalesCount.state === "value" && withDaily.rolling24hSalesCount.value,
  3,
);
assert.equal(withDaily.recentSales.length, 1);
assert.equal(withDaily.recentSales[0]?.providerEventId, "evt_1UhA4zJYPkrdM68VOOjFcV3j");

const missingInbox = toPlatformDashboardLiveView({
  organizations_requiring_attention: 0,
  active_subscriptions: 0,
  open_support_workload: 0,
  customer_success_indicators: {
    organizations_total: 0,
    healthy_ratio_pct: 100,
  },
  payment_status_summary: {},
  marketplace_moderation: {},
});
assert.equal(missingInbox.supportOpen.state, "unavailable");
assert.equal(missingInbox.supportWaiting.state, "unavailable");
assert.equal(missingInbox.healthyRatioPct.state, "unavailable");
assert.equal(missingInbox.pastDue.state, "unavailable");
assert.equal(missingInbox.skillsPublished.state, "unavailable");
assert.equal(missingInbox.organizationsTotal.state === "value" && missingInbox.organizationsTotal.value, 0);

console.log("dashboard-live-view.test.ts: ok");
