/**
 * Domain event → durable pending intent preparation (Agent 3 V7).
 * Post-commit shape only. Never arms transport. Dedupes by event+recipient+channel+version.
 */

import { DOMAIN_AUTOMATION_HANDLERS } from "./domain-automation-registry";
import { prepareCustomerLifecycleIntent } from "./customer-journey-orchestrator";
import type { CustomerLifecycleEmailEvent } from "./customer-lifecycle-events";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "./shared-system-email-events";
import { decideOperationalAlertRate } from "./operational-monitoring/rate-controls";

export const DOMAIN_EVENT_INTENT_BRIDGE_VERSION = "1.0.0" as const;

export type DomainEventIntentInput = {
  eventKind: string;
  eventId: string;
  recipientRef: string;
  channel: "platform" | "email" | "push";
  templateVersion: string;
  paymentVerified?: boolean;
  cancelledOrSuperseded?: boolean;
};

export type DomainEventIntentResult =
  | {
      ok: true;
      pending: true;
      outboundArmed: false;
      dedupeKey: string;
      templateKey: string | null;
      producer: string;
      channels: readonly string[];
      rate: ReturnType<typeof decideOperationalAlertRate>;
    }
  | {
      ok: false;
      reason: string;
      outboundArmed: false;
      pending: false;
    };

function dedupeKey(input: DomainEventIntentInput): string {
  return [
    input.eventKind,
    input.eventId,
    input.recipientRef,
    input.channel,
    input.templateVersion,
  ].join("::");
}

export function prepareDomainEventIntent(
  input: DomainEventIntentInput,
): DomainEventIntentResult {
  const providerArmed = SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED;
  if (providerArmed) {
    return {
      ok: false,
      reason: "provider_send_unexpectedly_armed",
      outboundArmed: false,
      pending: false,
    };
  }
  if (input.cancelledOrSuperseded) {
    return {
      ok: false,
      reason: "event_cancelled_or_superseded",
      outboundArmed: false,
      pending: false,
    };
  }

  const handler = DOMAIN_AUTOMATION_HANDLERS.find((h) => h.eventKind === input.eventKind);
  if (handler) {
    const rate = decideOperationalAlertRate({
      eventKey: handler.operationalEventKey ?? "integration_failure",
      recordRef: input.recipientRef,
      severity: "informational",
      recentCountInWindow: null,
      lastEmittedAtIso: null,
    });
    return {
      ok: true,
      pending: true,
      outboundArmed: false,
      dedupeKey: dedupeKey(input),
      templateKey: handler.templateKey,
      producer: handler.producer,
      channels: handler.channelPreference,
      rate,
    };
  }

  // Fallback: customer lifecycle event keys
  const lifecycle = prepareCustomerLifecycleIntent({
    event: input.eventKind as CustomerLifecycleEmailEvent,
    paymentVerified: input.paymentVerified === true,
  });
  if (!lifecycle.ok) {
    return {
      ok: false,
      reason: lifecycle.reason,
      outboundArmed: false,
      pending: false,
    };
  }
  return {
    ok: true,
    pending: true,
    outboundArmed: false,
    dedupeKey: dedupeKey(input),
    templateKey: lifecycle.templateKey,
    producer: lifecycle.producer,
    channels: lifecycle.channels,
    rate: decideOperationalAlertRate({
      eventKey: "integration_failure",
      recordRef: input.recipientRef,
      severity: "informational",
      recentCountInWindow: null,
      lastEmittedAtIso: null,
    }),
  };
}
