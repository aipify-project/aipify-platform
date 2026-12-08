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
};

export function prepareOperationalNotification(input: {
  eventKey: OperationalEventKey;
  recordRef: string;
  title: string;
  body: string;
  configuredRecipients: OperationalRecipientPreference[];
  windowBucket?: string;
}):
  | { ok: true; envelope: OperationalNotificationEnvelope }
  | { ok: false; reason: string } {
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

  const platformRecipients = resolveOperationalRecipients({
    configured: input.configuredRecipients,
    severity: def.severity,
    channel: "platform",
  });
  if (!platformRecipients.ok) {
    return { ok: false, reason: platformRecipients.reason };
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
    },
  };
}
