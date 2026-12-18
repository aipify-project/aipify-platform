import assert from "node:assert/strict";
import { isIso4217Currency, normalizeIso4217Currency } from "./iso-4217-currency";

assert.equal(normalizeIso4217Currency("eur"), "EUR");
assert.equal(normalizeIso4217Currency(" NOK "), "NOK");
assert.equal(normalizeIso4217Currency("usd"), "USD");
assert.equal(normalizeIso4217Currency("NO"), null);
assert.equal(normalizeIso4217Currency("ZZZ"), null);
assert.equal(normalizeIso4217Currency(""), null);
assert.equal(normalizeIso4217Currency(null), null);
assert.equal(isIso4217Currency("JPY"), true);
assert.equal(isIso4217Currency("12A"), false);

console.log("iso-4217-currency.test.ts: ok");
