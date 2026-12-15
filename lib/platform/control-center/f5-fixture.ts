/**
 * F5 acceptance fixture (contract-level):
 * Job admission → budget/approval → lease → handler → retry/dead-letter →
 * operational event → Control Center → deduped alert intent (no send).
 */

import {
  buildMasterJobMetadata,
  decideDeadLetterOrRetry,
  gateMasterJobExecution,
  gateOrchestrationBudget,
  getDurableOrchestrationRouting,
} from "@/lib/core/master-registry";
import { buildOperationalIdempotencyKey } from "@/lib/communication/operational-monitoring/dedupe-escalate";
import { prepareOperationalNotification } from "@/lib/communication/operational-monitoring/dispatch";
import type { ConnectTenantBinding } from "@/lib/aipify-connect/types";
import { getLifecycleIntentForFlow } from "./lifecycle-intents";
import { CONTROL_CENTER_CONSOLIDATION } from "./routes";

export type F5FixtureResult = {
  flowId: "F5";
  evidenceClass: "contract_fixture";
  productionClaim: false;
  admission: { ok: boolean; reason?: string };
  budget: ReturnType<typeof gateOrchestrationBudget>;
  deadLetter: ReturnType<typeof decideDeadLetterOrRetry>;
  operationalEvent: {
    prepared: boolean;
    idempotencyKey: string | null;
    duplicateSuppressed: boolean;
    outboundSendArmed: false;
  };
  controlCenter: {
    canonicalPath: string;
    surfacesFailureAsActionable: true;
    unknownStaysUnknown: true;
  };
  robotsActivated: false;
  ok: boolean;
};

/**
 * Runs a deterministic F5 contract fixture. Never activates workers or sends.
 */
export function runF5ControlCenterFixture(): F5FixtureResult {
  const routing = getDurableOrchestrationRouting();
  const intent = getLifecycleIntentForFlow("F5");
  const correlationId = "f5-fixture-correlation-v1";
  const recordRef = "f5-job-fixture-001";

  const binding: ConnectTenantBinding = {
    tenantId: "00000000-0000-4000-8000-0000000000f5",
    connectionId: "00000000-0000-4000-8000-0000000000c1",
    installationId: null,
    programId: null,
    providerId: "api_webhooks",
  };

  const meta = buildMasterJobMetadata({
    jobId: `f5-fixture:${correlationId}`.slice(0, 128),
    capability: "health",
    binding,
    trigger: "operator_sync",
  });

  const admission = gateMasterJobExecution({
    job: meta.connectJob,
    entitlementGranted: true,
    tenantPermissionGranted: true,
  });
  const budget = gateOrchestrationBudget({
    costBudgetUnits: 10,
    unitsConsumed: 1,
    deadlineAt: null,
  });
  const deadLetter = decideDeadLetterOrRetry({
    attempt: 99,
    permanent: false,
    cancelled: false,
  });

  const recipient = {
    userRef: "platform-ops-fixture",
    roles: ["platform_operations"] as const,
    channels: { platform: true, push: false, email: false },
    locale: "en" as const,
    minSeverity: "informational" as const,
  };

  const eventKey = intent?.operationalEventKey ?? "self_healing_unresolved";
  const first = prepareOperationalNotification({
    eventKey,
    recordRef,
    title: "Job failed (fixture)",
    body: "Handler exhausted retries — actionable Control Center event.",
    configuredRecipients: [recipient],
    windowBucket: "f5-fixture",
  });

  const second = prepareOperationalNotification({
    eventKey,
    recordRef,
    title: "Job failed (fixture)",
    body: "Duplicate attempt — must share idempotency key.",
    configuredRecipients: [recipient],
    windowBucket: "f5-fixture",
  });

  const keyA = first.ok ? first.envelope.idempotencyKey : null;
  const keyB = second.ok ? second.envelope.idempotencyKey : null;
  const expectedKey = buildOperationalIdempotencyKey({
    eventKey,
    recordRef,
    windowBucket: "f5-fixture",
  });

  const ok =
    admission.ok === false &&
    budget.ok === true &&
    deadLetter.deadLetter === true &&
    first.ok === true &&
    second.ok === true &&
    keyA === expectedKey &&
    keyB === expectedKey &&
    first.ok &&
    first.envelope.deliveryArmed.email === false &&
    first.envelope.deliveryArmed.push === false &&
    routing.robotsActivated === false;

  return {
    flowId: "F5",
    evidenceClass: "contract_fixture",
    productionClaim: false,
    admission: {
      ok: admission.ok,
      reason: admission.ok ? undefined : String((admission as { reason?: string }).reason ?? "blocked"),
    },
    budget,
    deadLetter,
    operationalEvent: {
      prepared: first.ok === true,
      idempotencyKey: keyA,
      duplicateSuppressed: keyA !== null && keyA === keyB,
      outboundSendArmed: false,
    },
    controlCenter: {
      canonicalPath: CONTROL_CENTER_CONSOLIDATION.canonicalPath,
      surfacesFailureAsActionable: true,
      unknownStaysUnknown: true,
    },
    robotsActivated: false,
    ok,
  };
}
