import assert from "node:assert/strict";
import {
  COMMUNICATIONS_HUB_LINKS,
  COMMUNICATIONS_HUB_TABS,
  COMMUNICATIONS_HUB_VERSION,
  parseCommunicationsHubTab,
} from "./communications-hub";

assert.equal(COMMUNICATIONS_HUB_VERSION, "1.0.0");
assert.equal(COMMUNICATIONS_HUB_TABS.length, 8);
assert.equal(COMMUNICATIONS_HUB_LINKS.length, 8);
assert.equal(parseCommunicationsHubTab(undefined), "overview");
assert.equal(parseCommunicationsHubTab("templates"), "templates");
assert.equal(parseCommunicationsHubTab("unknown"), "overview");
assert.ok(COMMUNICATIONS_HUB_LINKS.every((l) => l.href.startsWith("/platform/")));
assert.ok(
  COMMUNICATIONS_HUB_LINKS.some((l) => l.href.includes("/platform/support")),
);
assert.ok(
  COMMUNICATIONS_HUB_LINKS.some((l) =>
    l.href.includes("/platform/communications/email-studio"),
  ),
);
assert.ok(
  COMMUNICATIONS_HUB_LINKS.some((l) => l.href.includes("/platform/control-center")),
);
assert.ok(
  COMMUNICATIONS_HUB_LINKS.some((l) => l.href.includes("/platform/language-center")),
);

console.log("platform/communications-hub.test.ts: ok");
