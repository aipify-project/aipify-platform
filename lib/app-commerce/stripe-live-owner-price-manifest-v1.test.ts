import assert from "node:assert/strict";
import {
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1,
  STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT,
  summarizeStripeLiveOwnerManifestV1,
  evaluateStripeLiveManifestPriceProof,
} from "./stripe-live-owner-price-manifest-v1";

const summary = summarizeStripeLiveOwnerManifestV1();
assert.equal(summary.rowCount, STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT);
assert.equal(summary.explicitPriceIds, 26);
assert.equal(summary.missingPriceIds, 1);
assert.deepEqual(summary.missingKeys, ["sales_partner_starter_month"]);

const ids = new Set(
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.map((r) => r.stripePriceId).filter(Boolean)
);
assert.equal(ids.size, 26, "manifest price IDs must be unique");

const design = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.find((r) => r.manifestKey === "design_pack_one_time");
assert.ok(design?.stripePriceId?.startsWith("price_"));

const proofOk = evaluateStripeLiveManifestPriceProof({
  row: design!,
  price: {
    id: design!.stripePriceId!,
    livemode: true,
    active: true,
    currency: "nok",
    unitAmount: 49900,
    type: "one_time",
    recurringInterval: null,
    recurringIntervalCount: null,
    taxBehavior: "exclusive",
    productId: "prod_example",
  },
});
assert.equal(proofOk.ok, true);

console.log("stripe-live-owner-price-manifest-v1: ok");