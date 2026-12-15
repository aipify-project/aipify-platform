/**
 * Wire F1–F5 + Agent 1 commercial journey kinds → communication intents.
 * Outbound send gates stay disarmed. Booking reminder / receipt intents may be prepared, never sent.
 */

import {
  COMMERCIAL_JOURNEY_EVENT_KINDS,
  COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID,
  type CommercialJourneyEventKind,
} from "@/lib/app-commerce/commercial-journey-events";
import {
  OPERATIONAL_EVENT_KEYS,
  type OperationalEventKey,
} from "@/lib/communication/operational-monitoring/events";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

export const CONTROL_CENTER_LIFECYCLE_INTENTS_VERSION = "1.0.0" as const;

export const FOUNDATION_FLOW_IDS = ["F1", "F2", "F3", "F4", "F5"] as const;
export type FoundationFlowId = (typeof FOUNDATION_FLOW_IDS)[number];

export type LifecycleIntentSource =
  | "website_page_studio"
  | "booking_calendar"
  | "connect_install"
  | "commercial_journey"
  | "orchestration_job"
  | "operational_monitor";

export type LifecycleCommunicationIntent = {
  flowId: FoundationFlowId;
  source: LifecycleIntentSource;
  intentKey: string;
  correlationRequired: true;
  dedupeRequired: true;
  cooldownAware: true;
  rateLimitAware: true;
  actionableErrorsRequired: true;
  outboundSendArmed: false;
  ownerAlertYesSeparate: true;
  /** Optional map into operational event catalog when applicable. */
  operationalEventKey: OperationalEventKey | null;
  notes: string;
};

/** Canonical map — prepared intents only; never auto-send. */
export const FOUNDATION_LIFECYCLE_INTENTS: readonly LifecycleCommunicationIntent[] = [
  {
    flowId: "F1",
    source: "website_page_studio",
    intentKey: "website.publish_proof_or_attention",
    correlationRequired: true,
    dedupeRequired: true,
    cooldownAware: true,
    rateLimitAware: true,
    actionableErrorsRequired: true,
    outboundSendArmed: false,
    ownerAlertYesSeparate: true,
    operationalEventKey: "self_healing_unresolved",
    notes: "Kompis → draft → preview → publish → proof/rollback. A3 notifies ops only; A4 owns CMS.",
  },
  {
    flowId: "F2",
    source: "booking_calendar",
    intentKey: "booking.reminder_or_confirmation",
    correlationRequired: true,
    dedupeRequired: true,
    cooldownAware: true,
    rateLimitAware: true,
    actionableErrorsRequired: true,
    outboundSendArmed: false,
    ownerAlertYesSeparate: true,
    operationalEventKey: null,
    notes: "Reminder and confirmation intents may be built; send remains disarmed until YES.",
  },
  {
    flowId: "F3",
    source: "connect_install",
    intentKey: "connect.sync_or_vault_attention",
    correlationRequired: true,
    dedupeRequired: true,
    cooldownAware: true,
    rateLimitAware: true,
    actionableErrorsRequired: true,
    outboundSendArmed: false,
    ownerAlertYesSeparate: true,
    operationalEventKey: "integration_failure",
    notes: "Connect install → vault/test → signed event. Ops alert only; robots off.",
  },
  {
    flowId: "F4",
    source: "commercial_journey",
    intentKey: "commerce.invoice_receipt_or_entitlement",
    correlationRequired: true,
    dedupeRequired: true,
    cooldownAware: true,
    rateLimitAware: true,
    actionableErrorsRequired: true,
    outboundSendArmed: false,
    ownerAlertYesSeparate: true,
    operationalEventKey: "invoice_or_receipt_missing",
    notes: "Agent 1 journey events → receipt/invoice intent. Payment-verified gate preserved.",
  },
  {
    flowId: "F5",
    source: "orchestration_job",
    intentKey: "orchestration.job_failure_ops_alert",
    correlationRequired: true,
    dedupeRequired: true,
    cooldownAware: true,
    rateLimitAware: true,
    actionableErrorsRequired: true,
    outboundSendArmed: false,
    ownerAlertYesSeparate: true,
    operationalEventKey: "self_healing_unresolved",
    notes: "Job failure → one actionable Control Center event → deduped alert intent; no send.",
  },
] as const;

export function listCommercialJourneyKindsForControlCenter(): readonly CommercialJourneyEventKind[] {
  return COMMERCIAL_JOURNEY_EVENT_KINDS;
}

export function assertLifecycleOutboundDisarmed(): {
  ok: true;
  sharedProviderSendArmed: false;
  commercialContractId: typeof COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID;
  operationalCatalogSize: number;
} {
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    throw new Error("lifecycle intents require SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED=false");
  }
  return {
    ok: true,
    sharedProviderSendArmed: false,
    commercialContractId: COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID,
    operationalCatalogSize: OPERATIONAL_EVENT_KEYS.length,
  };
}

export function getLifecycleIntentForFlow(
  flowId: FoundationFlowId,
): LifecycleCommunicationIntent | undefined {
  return FOUNDATION_LIFECYCLE_INTENTS.find((i) => i.flowId === flowId);
}
