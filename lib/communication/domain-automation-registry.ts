/**
 * Domain automation event → communication handler map (Agent 3).
 * Producers A1/A2/A4/A5; consumer A3. Outbound send always disarmed here.
 */

import { COMMERCIAL_JOURNEY_EVENT_KINDS } from "@/lib/app-commerce/commercial-journey-events";
import { OPERATIONAL_EVENT_KEYS, type OperationalEventKey } from "./operational-monitoring/events";

export const DOMAIN_AUTOMATION_REGISTRY_VERSION = "1.0.0" as const;

export type DomainAutomationProducer = "A1" | "A2" | "A3" | "A4" | "A5";

export type DomainAutomationHandler = {
  producer: DomainAutomationProducer;
  eventKind: string;
  schemaVersion: string;
  consumer: "A3";
  channelPreference: ReadonlyArray<"platform" | "email" | "push">;
  templateKey: string | null;
  operationalEventKey: OperationalEventKey | null;
  dedupeStrategy: "idempotency_key" | "occurrence_key" | "event_id";
  outboundSendArmed: false;
  cancellationInvalidatesPrior: boolean;
  notes: string;
};

const commercial: DomainAutomationHandler[] = COMMERCIAL_JOURNEY_EVENT_KINDS.map((kind) => ({
  producer: "A1" as const,
  eventKind: kind,
  schemaVersion: "agent1.business_commercial.journey_events.v1",
  consumer: "A3" as const,
  channelPreference: ["platform", "email"] as const,
  templateKey: `commerce.${kind}`,
  operationalEventKey:
    kind === "payment_failed"
      ? ("payment_failed" as const)
      : kind === "paid_but_activation_missing"
        ? ("payment_received_entitlement_missing" as const)
        : kind.includes("commission")
          ? ("commission_calculation_missing" as const)
          : null,
  dedupeStrategy: "idempotency_key" as const,
  outboundSendArmed: false as const,
  cancellationInvalidatesPrior: true,
  notes: "Agent 1 journey event — receipt ownership stays with provider where applicable.",
}));

const booking: DomainAutomationHandler[] = [
  {
    producer: "A5",
    eventKind: "booking.confirmation",
    schemaVersion: "agent5.booking.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "booking.confirmation",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: true,
    notes: "Confirmation intent from A5 reservation; timezone authoritative on booking.",
  },
  {
    producer: "A5",
    eventKind: "booking.reminder",
    schemaVersion: "agent5.booking.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["email", "platform"],
    templateKey: "booking.reminder",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: true,
    notes: "Reschedule/cancel must invalidate obsolete reminder jobs.",
  },
  {
    producer: "A5",
    eventKind: "booking.cancelled",
    schemaVersion: "agent5.booking.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "booking.cancelled",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: true,
    notes: "Cancels prior confirmation/reminder intents for same reservation.",
  },
  {
    producer: "A5",
    eventKind: "booking.reschedule",
    schemaVersion: "agent5.booking.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "booking.reschedule",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: true,
    notes: "Reschedule invalidates prior reminder schedule for same reservation.",
  },
  {
    producer: "A5",
    eventKind: "rental.handover",
    schemaVersion: "agent5.rental.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "rental.handover",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Rental handover notice — Aipify never holds rental funds.",
  },
  {
    producer: "A5",
    eventKind: "rental.return",
    schemaVersion: "agent5.rental.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "rental.return",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Rental return notice.",
  },
  {
    producer: "A5",
    eventKind: "rental.late",
    schemaVersion: "agent5.rental.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform", "email"],
    templateKey: "rental.late",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Late return notice — informational; no auto financial action.",
  },
  {
    producer: "A5",
    eventKind: "rental.maintenance",
    schemaVersion: "agent5.rental.communication.interface.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: "rental.maintenance",
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Maintenance notice for rental asset state.",
  },
  {
    producer: "A5",
    eventKind: "connect.sync_failure",
    schemaVersion: "agent5.connect.ops.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: "integration_failure",
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Connect sync failure → Control Center / Presence; robots remain off.",
  },
  {
    producer: "A5",
    eventKind: "connect.status_change",
    schemaVersion: "agent5.connect.ops.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: null,
    dedupeStrategy: "event_id",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Connect status/sync/revocation visibility for ops read models.",
  },
];

const website: DomainAutomationHandler[] = [
  {
    producer: "A4",
    eventKind: "website.publish_outcome",
    schemaVersion: "agent4.website.lifecycle.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: "self_healing_unresolved",
    dedupeStrategy: "event_id",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Publish/rollback outcomes only — A3 never writes public site.",
  },
  {
    producer: "A4",
    eventKind: "website.revision_outcome",
    schemaVersion: "agent4.website.lifecycle.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: null,
    dedupeStrategy: "event_id",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Revision/candidate build outcome for health/notification.",
  },
  {
    producer: "A4",
    eventKind: "page_studio.draft_saved",
    schemaVersion: "agent4.page_studio.v1",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: null,
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "Draft save — never triggers public send from A3.",
  },
];

const orchestration: DomainAutomationHandler[] = [
  {
    producer: "A2",
    eventKind: "job.failure_dead_letter",
    schemaVersion: "1.0.0",
    consumer: "A3",
    channelPreference: ["platform"],
    templateKey: null,
    operationalEventKey: "self_healing_unresolved",
    dedupeStrategy: "idempotency_key",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "F5 path — Control Center actionable event; owner alert YES separate.",
  },
  {
    producer: "A2",
    eventKind: "auth.security_notice",
    schemaVersion: "agent2.auth.v1",
    consumer: "A3",
    channelPreference: ["email", "platform"],
    templateKey: "auth.security_notice",
    operationalEventKey: null,
    dedupeStrategy: "event_id",
    outboundSendArmed: false,
    cancellationInvalidatesPrior: false,
    notes: "OTP/MFA copy coordination only — A2 owns auth provider/templates.",
  },
];

export const DOMAIN_AUTOMATION_HANDLERS: readonly DomainAutomationHandler[] = [
  ...commercial,
  ...booking,
  ...website,
  ...orchestration,
];

export function listDomainAutomationHandlers(
  producer?: DomainAutomationProducer,
): readonly DomainAutomationHandler[] {
  if (!producer) return DOMAIN_AUTOMATION_HANDLERS;
  return DOMAIN_AUTOMATION_HANDLERS.filter((h) => h.producer === producer);
}

export function assertAllAutomationHandlersDisarmed(): boolean {
  return DOMAIN_AUTOMATION_HANDLERS.every((h) => h.outboundSendArmed === false);
}

export function operationalKeysCoveredByAutomation(): readonly OperationalEventKey[] {
  const keys = new Set<OperationalEventKey>();
  for (const h of DOMAIN_AUTOMATION_HANDLERS) {
    if (h.operationalEventKey) keys.add(h.operationalEventKey);
  }
  // Ensure catalog size is known even if not all mapped
  for (const k of OPERATIONAL_EVENT_KEYS) {
    if (keys.has(k)) continue;
  }
  return [...keys];
}
