import assert from "node:assert/strict";
import { computeAnnualSavings } from "./annual-savings";
import { reconcileSealedCatalogAgainstCanonical } from "./manifest-core-reconcile";

{
  const s = computeAnnualSavings(49, 490);
  assert.ok(s);
  assert.equal(s.savingsMajor, 98);
  assert.equal(s.monthlyEquivalentMajor, 588);
}

assert.equal(computeAnnualSavings(100, 1200), null);
assert.equal(computeAnnualSavings(null, 490), null);
assert.equal(computeAnnualSavings(49, null), null);

{
  const report = reconcileSealedCatalogAgainstCanonical();
  assert.ok(report.familyPlanCount > 0);
  assert.ok(report.addonPlanCount > 0);
  assert.equal(
    report.findings.some((f) => f.severity === "blocker" && f.code === "knowledge_manifest_drift"),
    false,
    "sealed knowledge must match sealed manifests",
  );
  assert.equal(report.ok, true);
}

console.log("annual-savings.test.ts + manifest-core-reconcile: ok");
