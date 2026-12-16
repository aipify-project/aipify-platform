/**
 * Operational event → intent wiring map (Agent 3 V6).
 * Declares which peer events are prepared vs fixture-only.
 * Never arms outbound transport.
 */

import { DOMAIN_AUTOMATION_HANDLERS } from "./domain-automation-registry";
import { CUSTOMER_LIFECYCLE_CATALOG } from "./customer-lifecycle-events";
import { OPERATIONAL_EVENT_CATALOG } from "./operational-monitoring/events";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "./shared-system-email-events";
import { AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED } from "./aipify-newsletter";

export const OPERATIONAL_EVENT_WIRING_VERSION = "1.0.0" as const;

export type EventWiringClass = "wired" | "prepared" | "fixture" | "peer_owned";

export type OperationalEventWiringRow = {
  eventKey: string;
  owner: "A1" | "A2" | "A3" | "A4" | "A5" | "shared";
  class: EventWiringClass;
  channel: "customer_transactional" | "marketing" | "owner_ops" | "none";
  outboundArmed: false;
  remediationHref: string;
  note: string;
};

const PEER_ROWS: readonly Omit<OperationalEventWiringRow, "outboundArmed">[] = [
  {
    eventKey: "commerce.payment_verified",
    owner: "A1",
    class: "prepared",
    channel: "customer_transactional",
    remediationHref: "/platform/control-center?tab=workflows",
    note: "Stripe receipts owned externally — never duplicate.",
  },
  {
    eventKey: "commerce.payment_failed",
    owner: "A1",
    class: "prepared",
    channel: "customer_transactional",
    remediationHref: "/platform/control-center?tab=workflows",
    note: "Lifecycle intent prepared; send gated.",
  },
  {
    eventKey: "identity.login_safe",
    owner: "A2",
    class: "peer_owned",
    channel: "none",
    remediationHref: "/platform/control-center?tab=permissions",
    note: "Auth/MFA policy owned by Agent 2 — A3 consumes alerts only.",
  },
  {
    eventKey: "knowledge.feedback_aggregate",
    owner: "A2",
    class: "prepared",
    channel: "owner_ops",
    remediationHref: "/platform/control-center?tab=health",
    note: "Aggregate feedback visibility only — no raw cross-tenant content.",
  },
  {
    eventKey: "cms.publish_rollback",
    owner: "A4",
    class: "prepared",
    channel: "owner_ops",
    remediationHref: "/platform/control-center?tab=workflows",
    note: "Page Studio publish/rollback intents via domain automation registry.",
  },
  {
    eventKey: "booking.confirm_cancel",
    owner: "A5",
    class: "wired",
    channel: "customer_transactional",
    remediationHref: "/platform/control-center?tab=automation",
    note: "Booking handlers registered; cancel suppresses reminders.",
  },
  {
    eventKey: "rental.handover_return",
    owner: "A5",
    class: "wired",
    channel: "customer_transactional",
    remediationHref: "/platform/control-center?tab=automation",
    note: "Rental handlers registered; send disarmed.",
  },
  {
    eventKey: "connect.lease_revoke",
    owner: "A5",
    class: "prepared",
    channel: "owner_ops",
    remediationHref: "/platform/control-center?tab=integrations",
    note: "Connect durable counts unverified — never invent healthy.",
  },
];

export function buildOperationalEventWiring(): {
  version: typeof OPERATIONAL_EVENT_WIRING_VERSION;
  outboundArmed: false;
  newsletterScheduleActivated: false;
  rows: readonly OperationalEventWiringRow[];
  summary: {
    wired: number;
    prepared: number;
    fixture: number;
    peerOwned: number;
    domainHandlers: number;
    lifecycleEvents: number;
    operationalCatalog: number;
  };
} {
  const fromPeers: OperationalEventWiringRow[] = PEER_ROWS.map((r) => ({
    ...r,
    outboundArmed: false,
  }));

  const fromDomain: OperationalEventWiringRow[] = DOMAIN_AUTOMATION_HANDLERS.map((h) => ({
    eventKey: h.eventKind,
    owner: h.producer === "A3" ? "A3" : h.producer,
    class: "wired" as const,
    channel:
      h.templateKey == null
        ? ("owner_ops" as const)
        : ("customer_transactional" as const),
    outboundArmed: false as const,
    remediationHref: "/platform/control-center?tab=workflows",
    note: h.notes || "Domain automation handler registered; outbound disarmed.",
  }));

  const lifecycle: OperationalEventWiringRow[] = CUSTOMER_LIFECYCLE_CATALOG.map((r) => ({
    eventKey: r.event,
    owner: "A3",
    class: r.stripeReceiptException ? ("prepared" as const) : ("wired" as const),
    channel: r.stripeReceiptException
      ? ("none" as const)
      : ("customer_transactional" as const),
    outboundArmed: false as const,
    remediationHref: "/platform/communications/email-studio",
    note: r.stripeReceiptException
      ? "Stripe owns receipt — platform visibility only."
      : "Lifecycle catalog entry; send gated.",
  }));

  const rows = [...fromPeers, ...fromDomain, ...lifecycle];
  const wired = rows.filter((r) => r.class === "wired").length;
  const prepared = rows.filter((r) => r.class === "prepared").length;
  const fixture = rows.filter((r) => r.class === "fixture").length;
  const peerOwned = rows.filter((r) => r.class === "peer_owned").length;

  return {
    version: OPERATIONAL_EVENT_WIRING_VERSION,
    outboundArmed: false,
    newsletterScheduleActivated: AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
    rows,
    summary: {
      wired,
      prepared,
      fixture,
      peerOwned,
      domainHandlers: DOMAIN_AUTOMATION_HANDLERS.length,
      lifecycleEvents: CUSTOMER_LIFECYCLE_CATALOG.length,
      operationalCatalog: OPERATIONAL_EVENT_CATALOG.length,
    },
  };
}

export function assertOperationalOutboundDisarmed(): boolean {
  const providerArmed = SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED;
  const scheduleActivated = AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED;
  return providerArmed === false && scheduleActivated === false;
}
