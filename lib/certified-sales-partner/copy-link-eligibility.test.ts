import assert from "node:assert/strict";
import {
  firstEligibleCspSalesProductKey,
  listCspCopyLinkEligibilityProductKeys,
} from "./copy-link-eligibility";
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

const mixedCertOverview: CspParsedOverview = {
  partnerId: "partner-1",
  partnerStatus: "active",
  displayName: null,
  country: null,
  legalBusinessName: null,
  agreementAccepted: true,
  products: [
    {
      id: "product-bedrift",
      productKey: "kompis_bedrift",
      fixedCommissionAmount: null,
      currency: null,
      certificationStatus: "not_started",
    },
    {
      id: "product-web",
      productKey: "kompis_web",
      fixedCommissionAmount: null,
      currency: null,
      certificationStatus: "passed",
    },
  ],
  certifications: [
    {
      productId: "product-web",
      productKey: "kompis_web",
      status: "passed",
      score: 90,
      passedAt: "2026-01-01T00:00:00Z",
    },
  ],
};
assert.equal(firstEligibleCspSalesProductKey(mixedCertOverview), "kompis_web");
assert.equal(
  firstEligibleCspSalesProductKey({
    ...mixedCertOverview,
    products: mixedCertOverview.products.map((product) => ({
      ...product,
      certificationStatus: "not_started",
    })),
    certifications: [],
  }),
  null,
);

console.log("copy-link-eligibility.test.ts: ok");
