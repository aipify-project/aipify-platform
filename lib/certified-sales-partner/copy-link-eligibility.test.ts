import assert from "node:assert/strict";
import { listCspCopyLinkEligibilityProductKeys } from "./copy-link-eligibility";
import type { CspParsedOverview } from "./partner-overview";

function overview(productKeys: Array<string | null>): CspParsedOverview {
  return {
    partnerId: "partner-1",
    partnerStatus: "approved",
    displayName: null,
    country: null,
    legalBusinessName: null,
    agreementAccepted: true,
    products: productKeys.map((productKey, index) => ({
      id: `product-${index}`,
      productKey,
      fixedCommissionAmount: null,
      currency: null,
      certificationStatus: null,
    })),
    certifications: [],
  };
}

const keys = listCspCopyLinkEligibilityProductKeys(
  overview(["kompis_web", "sales_partner_commercial", "Sales-Partner"]),
);
assert.ok(keys.includes("kompis_web"));
assert.ok(keys.includes("kompis_bedrift"));
assert.ok(keys.includes("aipify_voice"));
assert.ok(keys.includes("sales_partner_commercial"));
assert.ok(keys.includes("sales_partner"));
assert.equal(keys.filter((key) => key === "kompis_web").length, 1);

const emptyCore = listCspCopyLinkEligibilityProductKeys(overview([]));
assert.deepEqual(emptyCore, ["kompis_web", "kompis_bedrift", "aipify_voice"]);
assert.equal(emptyCore.includes("sales_partner"), false);

console.log("copy-link-eligibility.test.ts: ok");
