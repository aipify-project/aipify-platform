import assert from "node:assert/strict";
import { runF5ControlCenterFixture } from "./f5-fixture";
import { attemptPrivilegedControl } from "./privileged-controls";
import { CONTROL_CENTER_CONSOLIDATION } from "./routes";
import { assertLifecycleOutboundDisarmed } from "./lifecycle-intents";

const fixture = runF5ControlCenterFixture();
assert.equal(fixture.flowId, "F5");
assert.equal(fixture.evidenceClass, "contract_fixture");
assert.equal(fixture.productionClaim, false);
assert.equal(fixture.robotsActivated, false);
assert.equal(fixture.operationalEvent.outboundSendArmed, false);
assert.equal(fixture.operationalEvent.duplicateSuppressed, true);
assert.equal(fixture.controlCenter.canonicalPath, CONTROL_CENTER_CONSOLIDATION.canonicalPath);
assert.equal(fixture.ok, true, JSON.stringify(fixture, null, 2));

const pause = attemptPrivilegedControl("pause");
assert.equal(pause.ok, false);
assert.equal(pause.mutatesLiveJobState, false);

const disarmed = assertLifecycleOutboundDisarmed();
assert.equal(disarmed.sharedProviderSendArmed, false);

console.log("platform/control-center/f5-fixture.test.ts: ok");
