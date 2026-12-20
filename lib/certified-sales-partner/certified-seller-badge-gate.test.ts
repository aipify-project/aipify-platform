import assert from "node:assert/strict";
import test from "node:test";
import { certifiedSellerSignaturePartnerActive } from "./certified-seller-badge-gate";

test("seller signature badge stays hidden until CSP status is selling", () => {
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "approved", growthStatus: "approved" }), false);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "in_academy", growthStatus: "approved" }), false);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "under_review", growthStatus: "certification_required" }), false);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "active", growthStatus: "approved" }), true);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "certified", growthStatus: "certified" }), true);
});

test("suspended or declined relations never show a certified seller badge", () => {
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "suspended", growthStatus: "approved" }), false);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "active", growthStatus: "suspended" }), false);
  assert.equal(certifiedSellerSignaturePartnerActive({ cspStatus: "terminated", growthStatus: "approved" }), false);
});
