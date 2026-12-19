import assert from "node:assert/strict";
import test from "node:test";
import {
  isCompanyAcademyProductKey,
  merchantProductAcademyKey,
} from "./product-key";

test("merchant product ids become stable company Academy keys", () => {
  const key = merchantProductAcademyKey("11111111-1111-4111-8111-111111111111");
  assert.equal(key, "11111111111141118111111111111111");
  assert.equal(isCompanyAcademyProductKey(key ?? ""), true);
  assert.equal(merchantProductAcademyKey("kompis_web"), null);
  assert.equal(merchantProductAcademyKey("not-a-uuid"), null);
});
