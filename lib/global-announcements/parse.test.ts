import assert from "node:assert/strict";
import { asRate, parseGlobalAnnouncementCenter } from "./parse";

// Missing / invalid rates are null — never 98.5 or 100.
assert.equal(asRate(undefined), null);
assert.equal(asRate(null), null);
assert.equal(asRate(""), null);
assert.equal(asRate("abc"), null);
assert.equal(asRate(true), null);
assert.equal(asRate(-1), null);
assert.equal(asRate(101), null);
assert.equal(asRate(0), 0);
assert.equal(asRate("87.5"), 87.5);

const empty = parseGlobalAnnouncementCenter({});
assert.ok(empty);
assert.equal(empty.overview.delivery_success_rate, null);

const withRows = parseGlobalAnnouncementCenter({
  overview: { delivery_success_rate: 92 },
  announcements: [{ id: "a1", title: "T", analytics: { views: 3 } }],
  analytics_summary: [{ announcement_id: "a1", title: "T", views: 3 }],
});
assert.ok(withRows);
assert.equal(withRows.overview.delivery_success_rate, 92);
assert.equal(withRows.announcements[0]?.analytics?.delivery_success_rate, null);
assert.equal(withRows.announcements[0]?.delivery_state, "unknown");
assert.equal(
  parseGlobalAnnouncementCenter({
    announcements: [{ id: "a2", delivery_state: "recorded" }],
  })?.announcements[0]?.delivery_state,
  "recorded",
);
assert.equal(withRows.analytics_summary[0]?.delivery_success_rate, null);

console.log("global-announcements parse.test.ts: ok");
