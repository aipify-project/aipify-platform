import assert from "node:assert/strict";
import {
  isFixtureProneSinceLastLoginSummary,
  parseSinceLastLoginEngineBundle,
} from "./parse";

assert.equal(
  isFixtureProneSinceLastLoginSummary("47 support requests resolved"),
  true,
);
assert.equal(
  isFixtureProneSinceLastLoginSummary("Revenue increased by 6%"),
  true,
);
assert.equal(
  isFixtureProneSinceLastLoginSummary("1 approval awaiting review"),
  true,
);
assert.equal(
  isFixtureProneSinceLastLoginSummary("Workflow rollback recommended"),
  true,
);
assert.equal(
  isFixtureProneSinceLastLoginSummary("2 new customers acquired"),
  false,
);

const filtered = parseSinceLastLoginEngineBundle({
  scope: "platform_admin",
  since: "2026-12-05T00:00:00.000Z",
  previous_login_at: null,
  generated_at: "2026-12-05T00:00:00.000Z",
  critical_header: null,
  is_empty: false,
  items: [
    {
      id: "a",
      event_type: "support",
      severity: "success",
      timestamp: "2026-12-05T00:00:00.000Z",
      tenant_scope: "platform",
      summary_text: "47 support requests resolved",
      deep_link: "/platform/support",
      action_required: false,
    },
    {
      id: "b",
      event_type: "customer",
      severity: "neutral",
      timestamp: "2026-12-05T00:00:00.000Z",
      tenant_scope: "platform",
      summary_text: "2 new customers acquired",
      deep_link: "/platform/customers",
      action_required: false,
    },
  ],
});

assert.ok(filtered);
assert.equal(filtered!.items.length, 1);
assert.equal(filtered!.items[0]?.id, "b");
assert.equal(filtered!.is_empty, false);

console.log("since-last-login/parse.test.ts: ok");
