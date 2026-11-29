import assert from "node:assert/strict";
import { AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED } from "./constants";
import { getProductOfAipifyAnalyticsOverview } from "./platform-analytics";

assert.equal(AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED, false);

const overview = getProductOfAipifyAnalyticsOverview();
assert.equal(overview.available, false);
assert.equal(overview.reason, "persistence_not_activated");
assert.equal(overview.metrics.redirectHits, null);
assert.equal(overview.metrics.confirmedVisits, null);
assert.equal(overview.metrics.conversions, null);
assert.equal(overview.notes.scannersAreNotHumans, true);
assert.equal(overview.coverage.globalClaimAllowed, false);
assert.ok(overview.coverage.wired >= 1);

console.log("aipify-product-attribution/platform-analytics.test.ts: ok");
