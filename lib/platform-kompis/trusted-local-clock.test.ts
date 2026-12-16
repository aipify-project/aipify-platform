import assert from "node:assert/strict";
import {
  formatKompisTrustedLocalClock,
  resolveKompisTrustedTimeZone,
} from "./trusted-local-clock";

assert.equal(resolveKompisTrustedTimeZone("no"), "Europe/Oslo");
assert.equal(resolveKompisTrustedTimeZone("nb-NO"), "Europe/Oslo");
assert.equal(resolveKompisTrustedTimeZone("sv"), "Europe/Stockholm");
assert.equal(resolveKompisTrustedTimeZone("da"), "Europe/Copenhagen");
assert.equal(resolveKompisTrustedTimeZone("en"), "Europe/Oslo");

const fixed = new Date("2026-12-16T12:00:00.000Z");
const noClock = formatKompisTrustedLocalClock("no", fixed);
assert.equal(noClock.timeZone, "Europe/Oslo");
assert.equal(noClock.isoUtc, "2026-12-16T12:00:00.000Z");
assert.match(noClock.localDisplay, /2026/);
assert.doesNotMatch(noClock.localDisplay, /UTC$/);

console.log("trusted-local-clock.test.ts: ok");
