import assert from "node:assert/strict";
import {
  buildCommercialSurfaceConsistencySnapshot,
  listSharedCommercialKnowledgeFamilies,
} from "./commercial-surface-consistency";

const snap = buildCommercialSurfaceConsistencySnapshot();
assert.equal(typeof snap.ok, "boolean");
assert.ok(Array.isArray(snap.families));
assert.ok(snap.families.length > 0);
assert.ok(snap.reconcile != null);
assert.ok(Array.isArray(snap.addonProductIds));

const knowledge = listSharedCommercialKnowledgeFamilies();
assert.ok(knowledge.length > 0);

console.log("commercial-surface-consistency.test.ts: ok");
