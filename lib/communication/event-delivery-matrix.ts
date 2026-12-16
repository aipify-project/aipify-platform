/**
 * Consolidated event → template delivery matrix (Agent 3 V7).
 * Coverage against V21 / V4 inventory. Outbound always disarmed here.
 */

import { CUSTOMER_LIFECYCLE_CATALOG } from "./customer-lifecycle-events";
import { DOMAIN_AUTOMATION_HANDLERS } from "./domain-automation-registry";
import { COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX } from "@/lib/email-studio/commercial-readiness-event-matrix";
import { SELLER_LIFECYCLE_CATALOG } from "./seller-lifecycle-events";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "./shared-system-email-events";
import { AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED } from "./aipify-newsletter";

export const EVENT_DELIVERY_MATRIX_VERSION = "1.0.0" as const;

export type EventDeliveryRow = {
  eventKey: string;
  family:
    | "customer_lifecycle"
    | "seller_lifecycle"
    | "commercial_readiness"
    | "domain_automation"
    | "marketing";
  producer: string;
  templateKey: string | null;
  required: boolean;
  stripeReceiptOwnedExternally: boolean;
  enablement: "wired" | "prepared" | "peer_blocked" | "missing_template";
  outboundArmed: false;
  evidenceNote: string;
};

export function buildEventDeliveryMatrix(): {
  version: typeof EVENT_DELIVERY_MATRIX_VERSION;
  outboundArmed: false;
  newsletterScheduleActivated: false;
  rows: readonly EventDeliveryRow[];
  summary: {
    total: number;
    wired: number;
    prepared: number;
    peerBlocked: number;
    missingTemplate: number;
    stripeExceptions: number;
  };
} {
  const rows: EventDeliveryRow[] = [];

  for (const r of CUSTOMER_LIFECYCLE_CATALOG) {
    rows.push({
      eventKey: r.event,
      family: "customer_lifecycle",
      producer: "A1/A3",
      templateKey: r.productTemplateBridge,
      required: r.contractual,
      stripeReceiptOwnedExternally: r.stripeReceiptException,
      enablement: r.stripeReceiptException
        ? "prepared"
        : r.productTemplateBridge
          ? "wired"
          : "missing_template",
      outboundArmed: false,
      evidenceNote: r.stripeReceiptException
        ? "Stripe owns receipt — no duplicate Aipify send."
        : "Lifecycle catalog; send gated.",
    });
  }

  for (const r of SELLER_LIFECYCLE_CATALOG) {
    rows.push({
      eventKey: r.event,
      family: "seller_lifecycle",
      producer: "A1/A3",
      templateKey: r.productTemplateBridge,
      required: r.contractual,
      stripeReceiptOwnedExternally: false,
      enablement: r.productTemplateBridge ? "wired" : "missing_template",
      outboundArmed: false,
      evidenceNote: "Seller lifecycle; program-scoped; send gated.",
    });
  }

  for (const r of COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX) {
    rows.push({
      eventKey: r.eventId,
      family: "commercial_readiness",
      producer: r.producerOwnership,
      templateKey: r.templateKey,
      required: true,
      stripeReceiptOwnedExternally: r.producerOwnership === "stripe_external",
      enablement:
        r.templateStatus === "missing_template"
          ? "missing_template"
          : r.sendGate === "blocked_external_owner"
            ? "peer_blocked"
            : "wired",
      outboundArmed: false,
      evidenceNote: r.notes,
    });
  }

  for (const h of DOMAIN_AUTOMATION_HANDLERS) {
    rows.push({
      eventKey: h.eventKind,
      family: "domain_automation",
      producer: h.producer,
      templateKey: h.templateKey,
      required: true,
      stripeReceiptOwnedExternally: false,
      enablement: "wired",
      outboundArmed: false,
      evidenceNote: h.notes,
    });
  }

  rows.push({
    eventKey: "newsletter.twice_monthly",
    family: "marketing",
    producer: "A3",
    templateKey: "newsletter.product_update",
    required: false,
    stripeReceiptOwnedExternally: false,
    enablement: "prepared",
    outboundArmed: false,
    evidenceNote:
      "1st/15th 10:00 Europe/Oslo proposed; scheduleActivated=false until YES.",
  });

  const wired = rows.filter((r) => r.enablement === "wired").length;
  const prepared = rows.filter((r) => r.enablement === "prepared").length;
  const peerBlocked = rows.filter((r) => r.enablement === "peer_blocked").length;
  const missingTemplate = rows.filter((r) => r.enablement === "missing_template").length;
  const stripeExceptions = rows.filter((r) => r.stripeReceiptOwnedExternally).length;

  return {
    version: EVENT_DELIVERY_MATRIX_VERSION,
    outboundArmed: false,
    newsletterScheduleActivated: AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
    rows,
    summary: {
      total: rows.length,
      wired,
      prepared,
      peerBlocked,
      missingTemplate,
      stripeExceptions,
    },
  };
}

export function assertEventDeliveryOutboundDisarmed(): boolean {
  const provider = SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED;
  const schedule = AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED;
  return provider === false && schedule === false;
}
