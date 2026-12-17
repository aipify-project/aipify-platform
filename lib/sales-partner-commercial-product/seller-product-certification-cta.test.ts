import assert from "node:assert/strict";
import {
  resolveSellerProductCourseCta,
  sellerProductFamilyGroupKey,
  parseSellerProductFamilyGroupKey,
} from "./seller-product-certification-cta";

assert.equal(
  sellerProductFamilyGroupKey("aipify", "kompis_bedrift"),
  "aipify::kompis_bedrift",
);
assert.deepEqual(parseSellerProductFamilyGroupKey("org-1::kompis_web"), {
  companyId: "org-1",
  productKey: "kompis_web",
});

{
  const start = resolveSellerProductCourseCta({
    productKey: "kompis_bedrift",
    certificationStatus: "not_started",
  });
  assert.equal(start.kind, "start_course");
  assert.ok(start.href?.includes("kompis_bedrift"));
  assert.equal(start.showAsBadge, false);
}

{
  const cont = resolveSellerProductCourseCta({
    productKey: "kompis_web",
    certificationStatus: "in_progress",
  });
  assert.equal(cont.kind, "continue_course");
}

{
  const testReady = resolveSellerProductCourseCta({
    productKey: "sales_partner",
    certificationStatus: "ready_for_exam",
  });
  assert.equal(testReady.kind, "take_test");
}

{
  const failed = resolveSellerProductCourseCta({
    productKey: "kompis_web",
    certificationStatus: "failed",
  });
  assert.equal(failed.kind, "retake_test");
}

{
  const passed = resolveSellerProductCourseCta({
    productKey: "kompis_web",
    certificationStatus: "passed",
  });
  assert.equal(passed.kind, "certified");
  assert.equal(passed.showAsBadge, true);
}

console.log("seller-product-certification-cta.test.ts: ok");
