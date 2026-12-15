import assert from "node:assert/strict";
import {
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1,
  STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT,
  summarizeStripeLiveOwnerManifestV1,
  listConfiguredCommercialPriceVariantsV1,
  evaluateStripeLiveManifestPriceProof,
} from "./stripe-live-owner-price-manifest-v1";

const summary = summarizeStripeLiveOwnerManifestV1();
assert.equal(summary.rowCount, STRIPE_LIVE_OWNER_MANIFEST_V1_EXPECTED_COUNT);
assert.equal(summary.explicitPriceIds, 27);
assert.equal(summary.missingPriceIds, 0);
assert.deepEqual(summary.missingKeys, []);

const display = listConfiguredCommercialPriceVariantsV1();
assert.equal(display.length, 27);
assert.equal(display.filter((r) => r.hasExplicitPriceId).length, 27);
assert.equal(
  display.find((r) => r.manifestKey === "sales_partner_starter_month")?.hasExplicitPriceId,
  true,
);
assert.equal(
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.find((r) => r.manifestKey === "sales_partner_starter_month")
    ?.stripePriceId,
  "price_1Uh7ejJYPkrdM68VJQBydK4H",
);
assert.ok(
  display.every((r) => r.priceIdHint == null || !r.priceIdHint.includes("sk_")),
);

const ids = new Set(
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.map((r) => r.stripePriceId).filter(Boolean)
);
assert.equal(ids.size, 27, "manifest price IDs must be unique");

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