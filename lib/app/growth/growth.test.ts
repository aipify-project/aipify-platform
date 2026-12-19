import assert from "node:assert/strict";
import { resolveAppGrowthDestination } from "./destination";
import { appGrowthSellerCardKind, resolveAppGrowthSellerState } from "./eligibility";
import { parsePublishedAppGrowthItems } from "./published";

assert.equal(resolveAppGrowthDestination("app.store"), "/app/store");
assert.equal(resolveAppGrowthDestination("app.academy"), "/app/academy");
assert.equal(resolveAppGrowthDestination("https://evil.example"), null);
assert.equal(appGrowthSellerCardKind("not_applied"), "recruit");
assert.equal(appGrowthSellerCardKind("fully_eligible"), "active");
assert.equal(
  resolveAppGrowthSellerState({
    partnerStatus: "pending",
    sellerAccessAllowed: false,
    sellerAccessUnavailable: false,
  }),
  "application_pending",
);
assert.equal(
  parsePublishedAppGrowthItems({
    items: [
      {
        id: "msg-1",
        title: "Published title",
        body: "Published body",
        destination_key: "app.store",
        cta_label: "Open store",
      },
      {
        id: "bad",
        title: "Bad",
        body: "Bad",
        destination_key: "javascript:alert(1)",
        cta_label: "Go",
      },
    ],
  }).length,
  1,
);

console.log("growth.test.ts: ok");
