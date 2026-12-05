import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyActionHistoryProvenance,
  filterOperationalActions,
  isDemoSeedAction,
} from "./action-history-provenance";
import type { PlatformAction } from "./action-engine";

function stub(partial: Partial<PlatformAction>): PlatformAction {
  return {
    id: "1",
    action_key: "custom_action",
    title: "t",
    reason_generated: "r",
    recommended_by: "src",
    environment_type: "customer",
    tenant_id: null,
    customer_name: null,
    risk_level: "low",
    status: "success",
    approval_status: "approved",
    prepared_steps: [],
    preview_changes: [],
    expected_outcome: null,
    expected_impact: null,
    estimated_execution_ms: 0,
    rollback_available: false,
    rollback_state: null,
    rollback_instructions: null,
    approved_by: null,
    approved_at: null,
    executed_by: null,
    executed_at: null,
    verification_result: null,
    execution_duration_ms: null,
    created_at: "2026-06-01T00:00:00.000Z",
    updated_at: "2026-06-01T00:00:00.000Z",
    ...partial,
  };
}

test("Nordic Retail AS and Baltic Commerce classify as demo_seed", () => {
  assert.equal(
    classifyActionHistoryProvenance(
      stub({ customer_name: "Nordic Retail AS", action_key: "pause_workflow" }),
    ),
    "demo_seed",
  );
  assert.equal(
    classifyActionHistoryProvenance(
      stub({ customer_name: "Baltic Commerce", action_key: "disable_integration" }),
    ),
    "demo_seed",
  );
  assert.equal(isDemoSeedAction(stub({ action_key: "clear_cache" })), true);
  assert.equal(
    isDemoSeedAction(
      stub({
        action_key: "retry_webhook",
        customer_name: "Aipify Group AS",
        environment_type: "internal",
      }),
    ),
    true,
  );
});

test("operational filter excludes demo seed by default", () => {
  const rows = [
    stub({ id: "a", customer_name: "Baltic Commerce", action_key: "disable_integration" }),
    stub({ id: "b", customer_name: "Acme Customer", action_key: "live_ops_action" }),
  ];
  assert.equal(filterOperationalActions(rows, false).length, 1);
  assert.equal(filterOperationalActions(rows, false)[0]?.id, "b");
  assert.equal(filterOperationalActions(rows, true).length, 2);
});
