/**
 * Prepare operational notification envelopes for Presence + email + push.
 * Does not send. SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED stays false.
 */

import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";
import type { PresenceNotificationLevel } from "@/lib/presence/notifications";
import {
  buildOperationalRecordHref,
  getOperationalEventDefinition,
  type OperationalEventKey,
  type OperationalSeverity,
} from "./events";
import { operationalSeverityToPresenceLevel } from "./severity";
import {
  resolveOperationalRecipients,
  type OperationalRecipientPreference,
} from "./recipients";
import { buildOperationalIdempotencyKey } from "./dedupe-escalate";
import { mapOperationalActionToPresence } from "./actions";
import {
  assertOperationalPushSendDisarmed,
  sanitizeOperationalPushPreview,
} from "./browser-push";
import {
  buildOperationalActionableError,
  evaluateOperationalRateLimit,
  type OperationalActionableError,
  type OperationalRateLimitMemory,
} from "./rate-limit";
import { getCanonicalCommunicationSource } from "@/lib/communication/canonical-communication-sources";

export type OperationalNotificationEnvelope = {
  eventKey: OperationalEventKey;
  severity: OperationalSeverity;
  presenceLevel: PresenceNotificationLevel;
  idempotencyKey: string;
  recordHref: string;
  titleKey: string;
  bodyKey: string;
  actions: Array<{
    operational: "acknowledge" | "resolve" | "view_record" | "escalate";
    presence: ReturnType<typeof mapOperationalActionToPresence>;
  }>;
  channels: {
    platform: { recipientUserRefs: string[] };
    push: { recipientUserRefs: string[]; preview: ReturnType<typeof sanitizeOperationalPushPreview> | null };
    email: { recipientUserRefs: string[]; deliveryAllowed: false };
  };
  deliveryArmed: {
    platform: true;
    push: false;
    email: false;
  };
  /** Future Aipify Connect / robot monitoring tag — same ops plane, no parallel engine. */
  connectMonitorTag: string;
};

export function prepareOperationalNotification(input: {
  eventKey: OperationalEventKey;
  recordRef: string;
  title: string;
  body: string;
  configuredRecipients: OperationalRecipientPreference[];
  windowBucket?: string;
  /** Optional process memory for cooldown / rate limits. */
  rateLimitMemory?: OperationalRateLimitMemory;
}):
  | { ok: true; envelope: OperationalNotificationEnvelope }
  | { ok: false; reason: string; actionable?: OperationalActionableError } {
  assertOperationalPushSendDisarmed();
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return { ok: false, reason: "shared_provider_send_unexpectedly_armed" };
  }

  const def = getOperationalEventDefinition(input.eventKey);
  if (!def) return { ok: false, reason: "unknown_event" };

  const presenceLevel = operationalSeverityToPresenceLevel(def.severity);
  const recordHref = buildOperationalRecordHref(def, input.recordRef);
  const idempotencyKey = buildOperationalIdempotencyKey({
    eventKey: input.eventKey,
    recordRef: input.recordRef,
    windowBucket: input.windowBucket,
  });

  if (input.rateLimitMemory) {
    const limited = evaluateOperationalRateLimit({
      memory: input.rateLimitMemory,
      eventKey: input.eventKey,
      severity: def.severity,
      idempotencyKey,
    });
    if (!limited.ok) {
      return {
        ok: false,
        reason: limited.reason,
        actionable: buildOperationalActionableError({
          code: limited.reason,
          summary:
            limited.reason === "cooldown_active"
              ? "Identical operational alert is in cooldown."
              : "Operational alert rate limit reached for this event window.",
          nextAction:
            "Open the Platform record, resolve or acknowledge the existing alert, then retry after the cooldown.",
          recordHref,
          severity: def.severity,
          eventKey: input.eventKey,
          retryAfterSeconds: limited.retryAfterSeconds,
        }),
      };
    }
  }

  const platformRecipients = resolveOperationalRecipients({
    configured: input.configuredRecipients,
    severity: def.severity,
    channel: "platform",
  });
  if (!platformRecipients.ok) {
    return {
      ok: false,
      reason: platformRecipients.reason,
      actionable: buildOperationalActionableError({
        code: platformRecipients.reason,
        summary: "No authorized Platform recipients are configured for this alert.",
        nextAction:
          "Configure authorized operational recipients in shared communication settings — never hardcode a mailbox.",
        recordHref,
        severity: def.severity,
        eventKey: input.eventKey,
      }),
    };
  }

  const pushRecipients = resolveOperationalRecipients({
    configured: input.configuredRecipients,
    severity: def.severity,
    channel: "push",
  });
  const emailRecipients = resolveOperationalRecipients({
    configured: input.configuredRecipients,
    severity: def.severity,
    channel: "email",
  });

  const preview = sanitizeOperationalPushPreview({
    title: input.title,
    body: input.body,
    href: recordHref,
  });

  return {
    ok: true,
    envelope: {
      eventKey: input.eventKey,
      severity: def.severity,
      presenceLevel,
      idempotencyKey,
      recordHref,
      titleKey: `platform.operationalMonitoring.events.${input.eventKey}.title`,
      bodyKey: `platform.operationalMonitoring.events.${input.eventKey}.body`,
      actions: [
        { operational: "view_record", presence: mapOperationalActionToPresence("view_record") },
        { operational: "acknowledge", presence: mapOperationalActionToPresence("acknowledge") },
        { operational: "resolve", presence: mapOperationalActionToPresence("resolve") },
        { operational: "escalate", presence: mapOperationalActionToPresence("escalate") },
      ],
      channels: {
        platform: {
          recipientUserRefs: platformRecipients.recipients.map((r) => r.userRef),
        },
        push: {
          recipientUserRefs: pushRecipients.ok
            ? pushRecipients.recipients.map((r) => r.userRef)
            : [],
          preview: pushRecipients.ok ? preview : null,
        },
        email: {
          recipientUserRefs: emailRecipients.ok
            ? emailRecipients.recipients.map((r) => r.userRef)
            : [],
          deliveryAllowed: false,
        },
      },
      deliveryArmed: {
        platform: true,
        push: false,
        email: false,
      },
      connectMonitorTag:
        getCanonicalCommunicationSource("operational_monitoring")?.connectMonitorTag ??
        "comm.ops_monitor",
    },
  };
}
