import assert from "node:assert/strict";
import {
  LEGACY_LOCALE_POLICY,
  PUBLIC_LEGACY_ACTIVATION_MATRIX_V3,
  listProposedLegacyGone,
  listProposedLegacyRedirects,
} from "./public-legacy-activation-matrix-v3";

assert.ok(PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.length >= 30);
assert.match(LEGACY_LOCALE_POLICY, /cookie/i);

const sources = new Set(PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.map((r) => r.source));
assert.ok(sources.has("/product"));
assert.ok(sources.has("/growth-partners"));
assert.ok(sources.has("/company"));

for (const row of listProposedLegacyRedirects()) {
  assert.equal(row.disposition.action, "propose_301");
  if (row.disposition.action === "propose_301") {
    assert.notEqual(row.disposition.destination, "/");
  }
}

// install/get-started may go to /start — still not blanket home for product hubs
const product = PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.find((r) => r.source === "/product");
assert.ok(product);
assert.equal(product?.disposition.action, "propose_301");
if (product?.disposition.action === "propose_301") {
  assert.equal(product.disposition.destination, "/#product");
}

assert.ok(listProposedLegacyGone().length >= 3);

const keep = PUBLIC_LEGACY_ACTIVATION_MATRIX_V3.filter((r) => r.disposition.action === "keep");
assert.ok(keep.some((r) => r.source === "/privacy"));
assert.ok(keep.some((r) => r.source === "/contact/support"));
assert.ok(keep.some((r) => r.source === "/book-demo"));

console.log("public-legacy-activation-matrix-v3.test.ts: ok");
