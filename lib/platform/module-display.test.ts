import assert from "node:assert/strict";
import {
  formatModuleKeysForDisplay,
  mergeSyntheticModuleIntoCatalog,
  resolveModuleDisplayLabel,
  syntheticModuleHealthState,
} from "./module-display";

assert.equal(
  resolveModuleDisplayLabel("analytics_ai", { analytics_ai: "Analysesenter" }, "Ukjent"),
  "Analysesenter",
);

assert.equal(
  resolveModuleDisplayLabel("analytics_ai", {}, "Ukjent"),
  "Analytics Center",
);

assert.equal(
  resolveModuleDisplayLabel("totally_unknown_module_x", {}, "Ukjent modul"),
  "Ukjent modul",
);

assert.deepEqual(
  formatModuleKeysForDisplay(["support_ai", "ghost_mod"], { support_ai: "Support" }, "?"),
  ["Support", "?"],
);

const merged = mergeSyntheticModuleIntoCatalog(["support_ai"], {
  moduleKey: "fixture_ops_probe",
  displayName: "Fixture Ops Probe",
  hasHealthAdapter: false,
});
assert.ok(merged.includes("fixture_ops_probe"));
assert.equal(
  syntheticModuleHealthState({
    moduleKey: "fixture_ops_probe",
    displayName: "Fixture Ops Probe",
    hasHealthAdapter: false,
  }),
  "unknown",
);
assert.equal(
  syntheticModuleHealthState({
    moduleKey: "fixture_ops_probe",
    displayName: "Fixture Ops Probe",
    hasHealthAdapter: true,
  }),
  "configured",
);

console.log("module-display.test.ts: ok");
