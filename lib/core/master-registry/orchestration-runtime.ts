/**
 * Executable but disarmed orchestration runtime (V2).
 * Runs only through injected adapters; default path fails closed (robots disarmed).
 * No cron, no live worker, no idle model calls, no busy loops.
 */

import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";
import {
  ORCHESTRATION_ADAPTER_CONTRACT,
  createFakeClock,
  createFixtureMemoryAdapter,
  type AdmissionInput,
  type MasterOrchestrationPersistenceAdapter,
  type OrchestrationClock,
  type OrchestrationJobRecord,
} from "./orchestration-adapters";
import { getDurableOrchestrationRouting } from "./durable-orchestration";
import { gateMasterActionRequest, type MasterActionRequest } from "./orchestration";

export type OrchestrationRuntimeConfig = {
  adapter: MasterOrchestrationPersistenceAdapter;
  clock: OrchestrationClock;
  /** Must stay false until owner YES flips CONNECT_ROBOTS_ACTIVATED. */
  allowLiveRobotPath: false;
};

export type OrchestrationStepResult =
  | {
      ok: true;
      phase: "admitted" | "leased" | "completed" | "dead_letter" | "retried";
      job?: OrchestrationJobRecord;
      notes: string[];
    }
  | {
      ok: false;
      phase: "admission" | "claim" | "complete" | "fail" | "gate";
      reason: string;
      notes: string[];
    };

export function createDisarmedOrchestrationRuntime(): OrchestrationRuntimeConfig {
  return {
    adapter: createFixtureMemoryAdapter({
      robotsDisarmed: true,
      requireDurableFlag: true,
    }),
    clock: createFakeClock(),
    allowLiveRobotPath: false,
  };
}

/**
 * Admit a job through fail-closed gates. Default disarmed adapter rejects.
 */
export function runOrchestrationAdmission(
  runtime: OrchestrationRuntimeConfig,
  input: AdmissionInput,
): OrchestrationStepResult {
  const notes: string[] = [
    `contract=${MASTER_REGISTRY_CONTRACT_VERSION}`,
    `adapter=${runtime.adapter.kind}`,
    `adapterDurable=${runtime.adapter.durable}`,
    `robotsActivated=${CONNECT_ROBOTS_ACTIVATED}`,
  ];
  if (runtime.allowLiveRobotPath !== false) {
    return {
      ok: false,
      phase: "gate",
      reason: "live_robot_path_forbidden",
      notes,
    };
  }
  if (CONNECT_ROBOTS_ACTIVATED) {
    // Even if flag flips elsewhere, this runtime module stays disarmed until rewritten under YES.
    notes.push("CONNECT_ROBOTS_ACTIVATED observed but V2 runtime remains disarmed");
  }
  const admitted = runtime.adapter.admit(input, runtime.clock);
  if (!admitted.ok) {
    return { ok: false, phase: "admission", reason: admitted.reason, notes };
  }
  return { ok: true, phase: "admitted", job: admitted.job, notes };
}

/**
 * Fixture-only happy path with an explicitly armed fixture adapter.
 * Still cannot claim durable/LIVE — adapter.durable must remain false.
 */
export function runFixtureOrchestrationCycle(input: {
  admission: AdmissionInput;
  workerId?: string;
  unitsConsumed?: number;
  forceFail?: boolean;
}): {
  environment: "fixture";
  durable: false;
  steps: OrchestrationStepResult[];
  routing: ReturnType<typeof getDurableOrchestrationRouting>;
  adapterContract: typeof ORCHESTRATION_ADAPTER_CONTRACT;
} {
  const clock = createFakeClock();
  const adapter = createFixtureMemoryAdapter({
    robotsDisarmed: false,
    requireDurableFlag: false,
  });
  const runtime: OrchestrationRuntimeConfig = {
    adapter,
    clock,
    allowLiveRobotPath: false,
  };
  const steps: OrchestrationStepResult[] = [];
  const admitted = runOrchestrationAdmission(runtime, input.admission);
  steps.push(admitted);
  if (!admitted.ok) {
    return {
      environment: "fixture",
      durable: false,
      steps,
      routing: getDurableOrchestrationRouting(),
      adapterContract: ORCHESTRATION_ADAPTER_CONTRACT,
    };
  }

  const claimed = adapter.claim(
    { workerId: input.workerId ?? "fixture_worker", leaseSeconds: 30 },
    clock,
  );
  if (!claimed.ok) {
    steps.push({
      ok: false,
      phase: "claim",
      reason: claimed.reason,
      notes: ["fixture_claim_failed"],
    });
    return {
      environment: "fixture",
      durable: false,
      steps,
      routing: getDurableOrchestrationRouting(),
      adapterContract: ORCHESTRATION_ADAPTER_CONTRACT,
    };
  }
  steps.push({
    ok: true,
    phase: "leased",
    job: claimed.job,
    notes: [`fence=${claimed.fenceToken}`],
  });

  if (input.forceFail) {
    const failed = adapter.fail(
      {
        jobId: claimed.job.jobId,
        fenceToken: claimed.fenceToken,
        permanent: true,
      },
      clock,
    );
    if (!failed.ok) {
      steps.push({
        ok: false,
        phase: "fail",
        reason: failed.reason,
        notes: [],
      });
    } else {
      steps.push({
        ok: true,
        phase: failed.decision.deadLetter ? "dead_letter" : "retried",
        notes: [`decision=${JSON.stringify(failed.decision)}`],
      });
    }
  } else {
    const completed = adapter.complete(
      {
        jobId: claimed.job.jobId,
        fenceToken: claimed.fenceToken,
        unitsConsumed: input.unitsConsumed ?? 1,
      },
      clock,
    );
    if (!completed.ok) {
      steps.push({
        ok: false,
        phase: "complete",
        reason: completed.reason,
        notes: [],
      });
    } else {
      steps.push({
        ok: true,
        phase: "completed",
        notes: ["fixture_complete"],
      });
    }
  }

  return {
    environment: "fixture",
    durable: false,
    steps,
    routing: getDurableOrchestrationRouting(),
    adapterContract: ORCHESTRATION_ADAPTER_CONTRACT,
  };
}

/** Gate a Trust Action request then optionally map to orchestration admission. */
export function prepareOrchestratedAction(input: {
  action: MasterActionRequest;
  approvalGranted: boolean;
  payloadKind: string;
}):
  | { ok: true; admission: AdmissionInput }
  | { ok: false; reason: string } {
  const gated = gateMasterActionRequest(input.action);
  if (!gated.ok) {
    return { ok: false, reason: gated.reason };
  }
  if (!input.approvalGranted && input.action.riskLevel >= 2) {
    return { ok: false, reason: "approval_required" };
  }
  return {
    ok: true,
    admission: {
      jobId: `job_${input.action.actionId}`,
      tenantId: input.action.tenantId,
      engineId: input.action.engineId,
      idempotencyKey: input.action.idempotencyKey,
      correlationId: input.action.correlationId,
      entitlementGranted: input.action.entitlementGranted,
      approvalGranted: input.approvalGranted || input.action.riskLevel < 2,
      costBudgetUnits: input.action.costBudgetUnits,
      deadlineAt: input.action.deadlineAt,
      payloadKind: input.payloadKind,
    },
  };
}
