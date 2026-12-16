/**
 * P0: intent_unresolved must not terminate general Kompis intelligence.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(
  join(process.cwd(), "lib/companion-runtime/community-companion-query.ts"),
  "utf8",
);

assert.match(source, /intent_unresolved/);
assert.match(source, /return null/);
assert.doesNotMatch(
  source,
  /if \(resolved\.outcome === "intent_unresolved"\) \{\s*const unresolved = buildSemanticOutcomeAnswer/,
);
assert.match(
  source,
  /Semantic routing is retrieval optimization only/,
);

const ask = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
assert.match(ask, /reasonAuthenticatedKompisAsk/);
assert.match(ask, /authorizedEvidence/);
assert.doesNotMatch(ask, /buildAppCommercialDiscoveryAnswer\(/);
assert.doesNotMatch(ask, /buildAppEntitlementProductsAnswer\(/);
assert.doesNotMatch(ask, /buildSellerAddressGuidanceAnswer\(/);

console.log("community-intent-unresolved-fallthrough.test.ts: ok");
