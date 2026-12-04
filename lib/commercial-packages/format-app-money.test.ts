import assert from "node:assert/strict";
import { formatAppMoney } from "./format-app-money";

assert.equal(formatAppMoney(null, "NOK", "no"), null);
assert.equal(formatAppMoney(undefined, "NOK", "no"), null);
assert.equal(formatAppMoney(499, null, "no"), null);
assert.equal(formatAppMoney(Number.NaN, "NOK", "no"), null);

const nok499 = formatAppMoney(499, "NOK", "no");
assert.ok(nok499);
assert.match(nok499, /499[,.]00/);

const nok2995 = formatAppMoney(299.5, "NOK", "no");
assert.ok(nok2995);
assert.match(nok2995, /299[,.]50/);

const zero = formatAppMoney(0, "NOK", "en");
assert.ok(zero);
assert.match(zero, /0\.00/);

const credit = formatAppMoney(-249, "NOK", "no");
assert.ok(credit);
assert.match(credit, /249[,.]00/);

const large = formatAppMoney(2500, "NOK", "no");
assert.ok(large);
assert.match(large, /2[\s\u00a0]?500[,.]00|2500[,.]00/);

console.log("format-app-money.test.ts: ok");
