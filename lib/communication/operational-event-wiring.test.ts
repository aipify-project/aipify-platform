import assert from "node:assert/strict";
import {
  assertOperationalOutboundDisarmed,
  buildOperationalEventWiring,
} from "./operational-event-wiring";

const wiring = buildOperationalEventWiring();
assert.equal(wiring.outboundArmed, false);
assert.equal(wiring.newsletterScheduleActivated, false);
assert.ok(wiring.summary.wired >= 1);
assert.ok(wiring.summary.domainHandlers >= 10);
assert.ok(wiring.summary.lifecycleEvents >= 10);
assert.ok(wiring.rows.every((r) => r.outboundArmed === false));
assert.ok(wiring.rows.some((r) => r.eventKey === "product_purchased"));
assert.equal(assertOperationalOutboundDisarmed(), true);

console.log("communication/operational-event-wiring.test.ts: ok");
