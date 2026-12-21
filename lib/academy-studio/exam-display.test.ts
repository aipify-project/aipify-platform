import assert from "node:assert/strict";
import test from "node:test";
import {
  academyLegacyIssuedDrawCount,
  academyStudioConfiguredExamCount,
  academyStudioExamCountDisplay,
} from "./exam-display";

test("Studio NULL or 0 is not a configured exam count", () => {
  assert.equal(academyStudioConfiguredExamCount(null), null);
  assert.equal(academyStudioConfiguredExamCount(0), null);
  assert.equal(academyStudioConfiguredExamCount(15), 15);
  assert.deepEqual(academyStudioExamCountDisplay({ storedStudioCount: null }), { kind: "not_configured" });
  assert.deepEqual(academyStudioExamCountDisplay({ storedStudioCount: 0 }), { kind: "not_configured" });
  assert.deepEqual(academyStudioExamCountDisplay({ storedStudioCount: 20 }), {
    kind: "configured",
    count: 20,
  });
});

test("legacy issued draw stays documented and is not treated as a Studio configured count", () => {
  assert.equal(
    academyLegacyIssuedDrawCount({ productKey: "kompis_web", storedCount: 0, bankCount: 25 }),
    15,
  );
  assert.equal(
    academyLegacyIssuedDrawCount({ productKey: "sales_partner", storedCount: 0, bankCount: 20 }),
    20,
  );
  assert.deepEqual(
    academyStudioExamCountDisplay({ storedStudioCount: null, storedCoreCount: 0 }),
    { kind: "not_configured" },
  );
});
