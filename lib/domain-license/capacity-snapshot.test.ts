import assert from "node:assert/strict";
import {
  buildDomainCapacitySnapshot,
  formatDomainCapacityTriple,
} from "./capacity-snapshot";
import {
  computeExtraSiteUnitMajorFromOrdinaryMonthly,
  EXTRA_SITE_PURCHASE_STATUS,
  prepareExtraSiteQuote,
} from "@/lib/kompis-multi-website/extra-site-quote-contract";

{
  // Core pool evidence shape: included=1, purchased_additional=2, used active+pending=2 → 3/2/1
  const snap = buildDomainCapacitySnapshot(
    { includedLicenses: 1, purchasedAdditionalLicenses: 2 },
    { usedCount: 2 },
  );
  assert.equal(snap.state, "known");
  if (snap.state === "known") {
    assert.equal(snap.total, 3);
    assert.equal(snap.used, 2);
    assert.equal(snap.available, 1);
  }
  assert.equal(formatDomainCapacityTriple(snap).label, "3/2/1");
}

{
  // If commercial intent were 2 licensed / 2 used → pool must be total 2 (not inferred from hostnames)
  const snap = buildDomainCapacitySnapshot(
    { includedLicenses: 2, purchasedAdditionalLicenses: 0 },
    { usedCount: 2 },
  );
  assert.equal(formatDomainCapacityTriple(snap).label, "2/2/0");
}

{
  const unknown = buildDomainCapacitySnapshot(null, { usedCount: 2 });
  assert.equal(unknown.state, "unknown");
  assert.equal(formatDomainCapacityTriple(unknown).label, "unavailable");
}

assert.equal(computeExtraSiteUnitMajorFromOrdinaryMonthly(199), 99.5);
assert.equal(EXTRA_SITE_PURCHASE_STATUS.purchaseEnabled, false);
assert.equal(
  prepareExtraSiteQuote({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    ordinaryVariantKey: "kompis_web_standard",
    currency: "NOK",
    extraSiteQuantity: 1,
    billingInterval: "month",
    eligibleTermConfirmed: true,
  }).ok,
  false,
);

console.log("capacity-snapshot.test.ts: OK");
