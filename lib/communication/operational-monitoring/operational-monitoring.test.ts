import assert from "node:assert/strict";
import {
  OPERATIONAL_EVENT_CATALOG,
  buildOperationalRecordHref,
  getOperationalEventDefinition,
} from "./events";
import { operationalSeverityToPresenceLevel } from "./severity";
import {
  assertNoHardcodedMailbox,
  resolveOperationalRecipients,
} from "./recipients";
import {
  buildOperationalIdempotencyKey,
  shouldEscalateOperationalAlert,
} from "./dedupe-escalate";
import {
  applyOperationalAcknowledge,
  applyOperationalResolve,
  hasFailedOperationalDelivery,
  type OperationalAlertLifecycle,
} from "./actions";
import {
  OPERATIONAL_BROWSER_PUSH_SEND_ARMED,
  sanitizeOperationalPushPreview,
} from "./browser-push";
import { prepareOperationalNotification } from "./dispatch";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

assert.equal(SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED, false);
assert.equal(OPERATIONAL_BROWSER_PUSH_SEND_ARMED, false);
assert.ok(OPERATIONAL_EVENT_CATALOG.length >= 14);

const def = getOperationalEventDefinition("payment_received_entitlement_missing");
assert.ok(def);
assert.equal(def?.severity, "critical");
assert.equal(operationalSeverityToPresenceLevel("critical"), "critical");
assert.equal(operationalSeverityToPresenceLevel("warning"), "action_required");

const href = buildOperationalRecordHref(def!, "rec_123");
assert.match(href, /rec_123/);

assert.throws(() => assertNoHardcodedMailbox("owner@example.com"));

const denied = resolveOperationalRecipients({
  configured: [],
  severity: "critical",
  channel: "email",
});
assert.equal(denied.ok, false);

const prefs = [
  {
    userRef: "user_ops_1",
    roles: ["platform_operations" as const],
    channels: { platform: true, push: true, email: true },
    locale: "en" as const,
    minSeverity: "warning" as const,
  },
];
const ok = resolveOperationalRecipients({
  configured: prefs,
  severity: "critical",
  channel: "platform",
});
assert.equal(ok.ok, true);

const key = buildOperationalIdempotencyKey({
  eventKey: "integration_failure",
  recordRef: "inc_9",
});
assert.match(key, /^ops-monitor:integration_failure:inc_9:/);

assert.equal(
  shouldEscalateOperationalAlert({
    severity: "critical",
    createdAtIso: new Date(Date.now() - 31 * 60_000).toISOString(),
    acknowledgedAtIso: null,
    resolvedAtIso: null,
  }),
  true,
);

let life: OperationalAlertLifecycle = {
  idempotencyKey: key,
  status: "open",
  acknowledgedAtIso: null,
  resolvedAtIso: null,
  deliveryHistory: [
    {
      channel: "email",
      status: "failed",
      attemptedAtIso: new Date().toISOString(),
      providerRef: null,
      failureReason: "provider_rejected",
    },
  ],
};
assert.equal(hasFailedOperationalDelivery(life), true);
life = applyOperationalAcknowledge(life, new Date().toISOString());
assert.equal(life.status, "acknowledged");
life = applyOperationalResolve(life, new Date().toISOString());
assert.equal(life.status, "resolved");

const preview = sanitizeOperationalPushPreview({
  title: "Payment 1500 NOK issue",
  body: "Invoice 1234567 failed for 99.00 EUR",
  href: "/platform/commercial/payments?ref=x",
});
assert.doesNotMatch(preview.body, /99\.00/);
assert.doesNotMatch(preview.title, /1500/);

const prepared = prepareOperationalNotification({
  eventKey: "self_healing_unresolved",
  recordRef: "sh_1",
  title: "Self-healing unresolved",
  body: "Incident needs attention",
  configuredRecipients: prefs,
});
assert.equal(prepared.ok, true);
if (prepared.ok) {
  assert.equal(prepared.envelope.deliveryArmed.email, false);
  assert.equal(prepared.envelope.deliveryArmed.push, false);
  assert.equal(prepared.envelope.deliveryArmed.platform, true);
  assert.ok(prepared.envelope.channels.platform.recipientUserRefs.includes("user_ops_1"));
  assert.equal(prepared.envelope.connectMonitorTag, "comm.ops_monitor");
}

console.log("operational-monitoring.test.ts: ok");
