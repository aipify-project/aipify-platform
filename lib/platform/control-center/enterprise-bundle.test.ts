import assert from "node:assert/strict";
import {
  buildEnterpriseControlCenterBundle,
  listControlCenterTelemetryGaps,
  CONTROL_CENTER_CONSOLIDATION,
} from "./index";

const bundle = buildEnterpriseControlCenterBundle();
assert.equal(bundle.contractVersion, "1.0.0");
assert.equal(bundle.secretsExposed, false);
assert.equal(bundle.crossTenantDataExposed, false);
assert.equal(bundle.inventory.robotsActivated, false);
assert.ok(bundle.inventory.engines.length >= 10);
assert.ok(bundle.tabs.includes("engines"));
assert.ok(bundle.workflows.lifecycleIntents.some((i) => i.flowId === "F5"));
assert.equal(bundle.workflows.outboundDisarmed.sharedProviderSendArmed, false);
assert.equal(bundle.automation.outboundDisarmed, true);
assert.ok(bundle.automation.handlerCount >= 10);
assert.equal(bundle.orchestration.budgetActualVerified, false);
assert.equal(bundle.activity.liveEventCountsVerified, false);
assert.equal(bundle.telemetry.liveCountsVerified, false);
assert.equal(bundle.telemetry.costs.actualSpendVerified, false);
assert.ok(bundle.telemetry.services.length >= 5);
assert.equal(bundle.externalAssistants.parallelMcpForbidden, true);
assert.equal(bundle.kompisFeedback.aggregate.crossTenantRawForbidden, true);
assert.ok(bundle.remediation.length >= 1);
assert.ok(bundle.remediation.every((r) => typeof r.href === "string" && r.href.startsWith("/")));
assert.equal(bundle.eventWiring.outboundArmed, false);
assert.ok(bundle.eventWiring.summary.wired >= 1);
assert.ok(bundle.eventWiring.summary.domainHandlers >= 10);
assert.equal(bundle.eventDeliveryMatrix.outboundArmed, false);
assert.equal(bundle.eventDeliveryMatrix.newsletterScheduleActivated, false);
assert.ok(bundle.eventDeliveryMatrix.summary.total >= 10);
assert.equal(bundle.domainEventBridge.outboundArmed, false);
assert.equal(bundle.domainEventBridge.samplePrepareOk, true);
assert.ok(bundle.privilegedControls.every((c) => c.enabled === false));
assert.equal(
  CONTROL_CENTER_CONSOLIDATION.legacyRedirectTarget,
  "/platform/control-center?tab=engines",
);

const gaps = listControlCenterTelemetryGaps();
assert.ok(gaps.includes("live_job_history_unverified"));
assert.ok(gaps.includes("budget_actual_spend_unverified"));

console.log("platform/control-center/enterprise-bundle.test.ts: ok");
