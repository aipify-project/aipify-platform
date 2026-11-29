import assert from "node:assert/strict";
import { buildSeatCapacityDisplay } from "./capacity-display";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const configured = buildSeatCapacityDisplay({
  maxActiveSellers: 10,
  activeSellerCount: 3,
});
assert.equal(configured.kind, "configured");
if (configured.kind === "configured") {
  assert.equal(configured.remaining, 7);
}

assert.equal(buildSeatCapacityDisplay({ maxActiveSellers: null, activeSellerCount: 0 }).kind, "not_configured");
assert.equal(buildSeatCapacityDisplay({ maxActiveSellers: -1, activeSellerCount: 0 }).kind, "invalid");

// Guard: journey notes forbid global hardcode; capacity helper must not embed a fixed 10 default.
const src = readFileSync(join(process.cwd(), "lib/sales-partner-commercial-product/capacity-display.ts"), "utf8");
assert.doesNotMatch(src, /maxActiveSellers\s*=\s*10/);
assert.doesNotMatch(src, /default.*10/);

console.log("sales-partner-commercial-product/capacity-display.test.ts: ok");
