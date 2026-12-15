import assert from "node:assert/strict";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "@/lib/core/master-registry";
import {
  buildPlatformControlCenterViewModel,
  buildPlatformControlCenterOverlays,
} from "./view-model";

assert.equal(MASTER_REGISTRY_CONTRACT_VERSION, "1.0.0");

const overlays = buildPlatformControlCenterOverlays();
assert.ok(overlays.some((o) => o.id === "communication.ops"));
assert.ok(overlays.every((o) => o.healthClass !== "healthy"));

const vm = buildPlatformControlCenterViewModel();
assert.equal(vm.contractVersion, "1.0.0");
assert.equal(vm.robotsActivated, false);
assert.equal(vm.privilegedRobotControlsAvailable, false);
assert.ok(vm.engines.length >= 10);
assert.ok(vm.engines.every((e) => e.secretsExposed === false));
assert.ok(vm.engines.every((e) => e.crossTenantDataExposed === false));
assert.ok(vm.engines.every((e) => e.healthClass !== "healthy" || e.runtimeEvidence === "verified"));

const sharedGate = vm.communicationGates.find((g) => g.id === "shared_provider_send");
assert.ok(sharedGate);
assert.equal(sharedGate!.armed, false);

assert.ok(vm.quickLinks.some((l) => l.href === "/platform/language-center"));
assert.ok(vm.quickLinks.some((l) => l.href === "/platform/communications/email-studio"));

console.log("platform/control-center/view-model.test.ts: ok");
