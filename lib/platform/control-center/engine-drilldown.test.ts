import assert from "node:assert/strict";
import { buildMasterEngineInventoryViewModel } from "@/lib/platform/master-engine-inventory";
import { buildEngineDrilldown } from "./engine-drilldown";
import { buildRemediationActions } from "./remediation";
import { buildOperationalTelemetryBundle } from "./operational-telemetry";

const inventory = buildMasterEngineInventoryViewModel();
const engine = inventory.engines[0];
assert.ok(engine);

const telemetry = buildOperationalTelemetryBundle();
const remediation = buildRemediationActions(telemetry.services);

const drilldown = buildEngineDrilldown({
  engine,
  telemetry: telemetry.services[0] ?? null,
  remediation,
  inventoryGeneratedAt: inventory.generatedAt,
});

assert.equal(drilldown.engineId, engine.id);
assert.ok(drilldown.deepLinks.length >= 1);
assert.ok(
  drilldown.evidenceState === "unavailable" ||
    drilldown.evidenceState === "partial" ||
    drilldown.evidenceState === "verified" ||
    drilldown.evidenceState === "off" ||
    drilldown.evidenceState === "stale",
);

console.log("platform/control-center/engine-drilldown.test.ts: ok");
