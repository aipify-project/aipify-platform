/**
 * Agent 2 post-M0 orchestration foundation — contract tests only.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  APPROVED_FOUNDATION_AGENTS,
  DURABLE_ORCHESTRATION_BOUNDS,
  FOUNDATION_AGENT_ASSIGNMENTS,
  decideDeadLetterOrRetry,
  gateOrchestrationBudget,
  getDurableOrchestrationRouting,
  getFoundationAgentAssignment,
} from "./index";

test("approved five-agent ownership map is complete and Agent 2 owns shared contracts", () => {
  assert.equal(APPROVED_FOUNDATION_AGENTS.length, 5);
  assert.equal(FOUNDATION_AGENT_ASSIGNMENTS.length, 5);
  const a2 = getFoundationAgentAssignment("agent_2_master_registry_orchestration");
  assert.equal(a2.ownsSharedCoreContracts, true);
  for (const row of FOUNDATION_AGENT_ASSIGNMENTS) {
    if (row.agent !== "agent_2_master_registry_orchestration") {
      assert.equal(row.ownsSharedCoreContracts, false);
    }
  }
});

test("durable routing reuses companion queue and does not activate robots", () => {
  const routing = getDurableOrchestrationRouting();
  assert.equal(routing.physicalQueue, "companion_claim_lease_retry");
  assert.equal(routing.robotsActivated, false);
  assert.equal(routing.durablePersistenceVerified, false);
  assert.equal(DURABLE_ORCHESTRATION_BOUNDS.workerActivationAllowed, false);
  assert.equal(DURABLE_ORCHESTRATION_BOUNDS.thirdQueueForbidden, true);
  assert.ok(routing.activationBlockedReasons.length > 0);
});

test("dead-letter and budget gates fail closed", () => {
  const dl = decideDeadLetterOrRetry({ attempt: 3, maxAttempts: 3 });
  assert.equal(dl.deadLetter, true);
  if (dl.deadLetter) assert.equal(dl.reason, "max_attempts");

  const retry = decideDeadLetterOrRetry({ attempt: 0, maxAttempts: 3 });
  assert.equal(retry.deadLetter, false);

  assert.equal(gateOrchestrationBudget({
    costBudgetUnits: null,
    unitsConsumed: 0,
    deadlineAt: null,
  }).ok, false);

  assert.equal(gateOrchestrationBudget({
    costBudgetUnits: 10,
    unitsConsumed: 11,
    deadlineAt: null,
  }).ok, false);

  assert.equal(gateOrchestrationBudget({
    costBudgetUnits: 10,
    unitsConsumed: 3,
    deadlineAt: "2099-01-01T00:00:00.000Z",
  }).ok, true);

  assert.equal(gateOrchestrationBudget({
    costBudgetUnits: 10,
    unitsConsumed: 0,
    deadlineAt: "2000-01-01T00:00:00.000Z",
    nowIso: "2026-12-15T12:00:00.000Z",
  }).ok, false);
});

console.log("orchestration-foundation.contract.test: ok");
