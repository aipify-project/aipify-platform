/**
 * Customer journey communication orchestrator (Agent 3).
 * Maps domain events → communication intents. Never duplicates Stripe receipts.
 * Outbound send remains disarmed.
 */

import {
  CUSTOMER_LIFECYCLE_CATALOG,
  mayEnqueueCustomerLifecycleEmail,
  type CustomerLifecycleEmailEvent,
} from "./customer-lifecycle-events";
import {
  DOMAIN_AUTOMATION_HANDLERS,
  type DomainAutomationHandler,
} from "./domain-automation-registry";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "./shared-system-email-events";

export const CUSTOMER_JOURNEY_ORCHESTRATOR_VERSION = "1.0.0" as const;

export type JourneyIntentPreparation =
  | {
      ok: true;
      eventKey: string;
      producer: string;
      templateKey: string | null;
      stripeReceiptOwnedExternally: boolean;
      outboundSendArmed: false;
      channels: readonly string[];
    }
  | {
      ok: false;
      reason: string;
      outboundSendArmed: false;
    };

export function prepareCustomerLifecycleIntent(input: {
  event: CustomerLifecycleEmailEvent;
  paymentVerified: boolean;
}): JourneyIntentPreparation {
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return { ok: false, reason: "provider_send_unexpectedly_armed", outboundSendArmed: false };
  }
  const def = CUSTOMER_LIFECYCLE_CATALOG.find((r) => r.event === input.event);
  if (!def) {
    return { ok: false, reason: "unknown_event", outboundSendArmed: false };
  }
  // Stripe-owned receipts: prepare platform visibility only — never enqueue duplicate email.
  if (def.stripeReceiptException) {
    if (def.requiresVerifiedPayment && !input.paymentVerified) {
      return { ok: false, reason: "payment_not_verified", outboundSendArmed: false };
    }
    return {
      ok: true,
      eventKey: def.event,
      producer: "A1/A3",
      templateKey: null,
      stripeReceiptOwnedExternally: true,
      outboundSendArmed: false,
      channels: ["platform"],
    };
  }
  const gate = mayEnqueueCustomerLifecycleEmail(input);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason, outboundSendArmed: false };
  }
  return {
    ok: true,
    eventKey: def.event,
    producer: "A1/A3",
    templateKey: def.productTemplateBridge,
    stripeReceiptOwnedExternally: false,
    outboundSendArmed: false,
    channels: ["platform", "email"],
  };
}

export function listJourneyAutomationCoverage(): {
  lifecycleEvents: number;
  domainHandlers: number;
  stripeReceiptExceptions: number;
  outboundDisarmed: true;
  handlers: readonly DomainAutomationHandler[];
} {
  return {
    lifecycleEvents: CUSTOMER_LIFECYCLE_CATALOG.length,
    domainHandlers: DOMAIN_AUTOMATION_HANDLERS.length,
    stripeReceiptExceptions: CUSTOMER_LIFECYCLE_CATALOG.filter((e) => e.stripeReceiptException)
      .length,
    outboundDisarmed: true,
    handlers: DOMAIN_AUTOMATION_HANDLERS,
  };
}

/** Resolve a domain automation handler for an event kind (A1–A5). */
export function resolveJourneyHandler(eventKind: string): DomainAutomationHandler | null {
  return DOMAIN_AUTOMATION_HANDLERS.find((h) => h.eventKind === eventKind) ?? null;
}
