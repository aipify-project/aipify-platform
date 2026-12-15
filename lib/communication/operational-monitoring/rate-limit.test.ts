import assert from "node:assert/strict";
import {
  buildOperationalActionableError,
  createOperationalRateLimitMemory,
  evaluateOperationalRateLimit,
} from "./rate-limit";
import { prepareOperationalNotification } from "./dispatch";

const memory = createOperationalRateLimitMemory();
const first = evaluateOperationalRateLimit({
  memory,
  eventKey: "integration_failure",
  severity: "critical",
  idempotencyKey: "ops-monitor:integration_failure:r1:open",
  nowMs: 1_000_000,
});
assert.equal(first.ok, true);

const cool = evaluateOperationalRateLimit({
  memory,
  eventKey: "integration_failure",
  severity: "critical",
  idempotencyKey: "ops-monitor:integration_failure:r1:open",
  nowMs: 1_000_000 + 5_000,
});
assert.equal(cool.ok, false);
if (!cool.ok) {
  assert.equal(cool.reason, "cooldown_active");
  assert.ok(cool.retryAfterSeconds > 0);
}

const recipients = [
  {
    userRef: "ops_1",
    roles: ["platform_operations" as const],
    channels: { platform: true, push: false, email: false },
    locale: "en" as const,
    minSeverity: "informational" as const,
  },
];

const prepared = prepareOperationalNotification({
  eventKey: "email_delivery_failed",
  recordRef: "msg_rate_1",
  title: "Delivery failed",
  body: "Provider rejected",
  configuredRecipients: recipients,
  rateLimitMemory: createOperationalRateLimitMemory(),
});
assert.equal(prepared.ok, true);
if (prepared.ok) {
  assert.equal(prepared.envelope.connectMonitorTag, "comm.ops_monitor");
}

const mem2 = createOperationalRateLimitMemory();
const a = prepareOperationalNotification({
  eventKey: "email_delivery_failed",
  recordRef: "msg_rate_2",
  title: "Delivery failed",
  body: "Provider rejected",
  configuredRecipients: recipients,
  rateLimitMemory: mem2,
});
assert.equal(a.ok, true);
const b = prepareOperationalNotification({
  eventKey: "email_delivery_failed",
  recordRef: "msg_rate_2",
  title: "Delivery failed",
  body: "Provider rejected",
  configuredRecipients: recipients,
  rateLimitMemory: mem2,
});
assert.equal(b.ok, false);
if (!b.ok) {
  assert.equal(b.reason, "cooldown_active");
  assert.ok(b.actionable);
  assert.equal(b.actionable?.connectMonitorTag, "comm.ops_monitor");
}

const actionable = buildOperationalActionableError({
  code: "provider_rejected",
  summary: "Email provider rejected the message.",
  nextAction: "Open delivery record and retry after confirming Resend status.",
  recordHref: "/platform/communications/delivery?ref=msg_1",
  severity: "warning",
  eventKey: "email_delivery_failed",
  retryAfterSeconds: 60,
});
assert.equal(actionable.connectMonitorTag, "comm.ops_monitor");
assert.equal(actionable.retryAfterSeconds, 60);

console.log("operational-monitoring/rate-limit.test.ts: ok");
