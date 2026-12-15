import assert from "node:assert/strict";
import {
  assertUniqueCanonicalDomains,
  CANONICAL_COMMUNICATION_SOURCES,
  getCanonicalCommunicationSource,
  listConnectMonitorTags,
} from "./canonical-communication-sources";

const unique = assertUniqueCanonicalDomains();
assert.equal(unique.ok, true);
if (unique.ok) {
  assert.ok(unique.domainCount >= 8);
}

assert.equal(
  getCanonicalCommunicationSource("operational_monitoring")?.sourcePath,
  "lib/communication/operational-monitoring/",
);
assert.equal(
  getCanonicalCommunicationSource("shared_outbox")?.forbidsParallel.includes("outbox"),
  true,
);

const tags = listConnectMonitorTags();
assert.equal(tags.length, CANONICAL_COMMUNICATION_SOURCES.length);
assert.ok(tags.includes("comm.ops_monitor"));
assert.ok(tags.includes("comm.customer_lifecycle"));

console.log("canonical-communication-sources.test.ts: ok");
