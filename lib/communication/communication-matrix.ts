/**
 * Communication matrix directions A–F (Agent 3 V21).
 * Maps ownership and scope — does not invent unsupported Core writers.
 */

export type CommunicationMatrixDirection = "A" | "B" | "C" | "D" | "E" | "F";

export type CommunicationMatrixRow = {
  direction: CommunicationMatrixDirection;
  label: string;
  senderActor: string;
  recipientResolver: string;
  tenantScope: string;
  storage: string;
  emailEligibility: string;
  routeEvidence: string;
  isolationNote: string;
};

export const COMMUNICATION_MATRIX: CommunicationMatrixRow[] = [
  {
    direction: "A",
    label: "Platform admin → APP customers",
    senderActor: "platform_admin",
    recipientResolver: "organization / eligible customer segment",
    tenantScope: "single tenant or authorized segment snapshot",
    storage: "platform communication / support correspondence",
    emailEligibility: "marketing or transactional per event; shared footer",
    routeEvidence: "app/platform communication + support surfaces",
    isolationNote: "No cross-tenant composer without segment snapshot + audit",
  },
  {
    direction: "B",
    label: "APP customers → Platform",
    senderActor: "customer_user",
    recipientResolver: "platform support / feedback inbox",
    tenantScope: "caller tenant only",
    storage: "support_requests / voc_feedback",
    emailEligibility: "transactional notices; recruitment CTA off by default",
    routeEvidence: "GET /api/aipify/support-requests/context · VoC reply_customer",
    isolationNote: "Closed cases reject reply until reopen",
  },
  {
    direction: "C",
    label: "Platform ↔ Aipify Growth Partners",
    senderActor: "platform_admin | growth_partner",
    recipientResolver: "Aipify Growth Partner program membership",
    tenantScope: "Aipify partner program (not merchant seller program)",
    storage: "partner communications",
    emailEligibility: "partner prefs + marketing gates",
    routeEvidence: "lib/partner-communications-email",
    isolationNote: "Never mix with merchant seller audiences",
  },
  {
    direction: "D",
    label: "Paid Sales Partner merchant ↔ own sellers",
    senderActor: "merchant_owner_admin | seller",
    recipientResolver: "program membership under merchant",
    tenantScope: "merchant program_id only",
    storage: "TCM / seller communication",
    emailEligibility: "program notices; footer CTA only if marketingEligible",
    routeEvidence: "lib/sales-partner-commercial-product/email-templates.ts",
    isolationNote: "Multi-program sellers keep separate membership context",
  },
  {
    direction: "E",
    label: "Shared notifications",
    senderActor: "system",
    recipientResolver: "notification preference + unread counters",
    tenantScope: "event owner tenant / program",
    storage: "notification engine / presence",
    emailEligibility: "optional email per preference; support/finance route correctly",
    routeEvidence: "lib/notification · lib/communication/shared-system-email-events.ts",
    isolationNote: "Deduplicate by event ownership + idempotency key",
  },
  {
    direction: "F",
    label: "Support vs seller plane separation",
    senderActor: "n/a (policy)",
    recipientResolver: "plane-specific",
    tenantScope: "support plane ≠ merchant seller plane ≠ Growth Partner plane",
    storage: "direct-message-planes",
    emailEligibility: "per plane",
    routeEvidence: "lib/communication/direct-message-planes.ts",
    isolationNote: "No CSP plane leakage; privileged platform access audited",
  },
];

export function communicationMatrixDirections(): CommunicationMatrixDirection[] {
  return COMMUNICATION_MATRIX.map((r) => r.direction);
}

/** Cross-link matrix directions to domain automation producers (disarmed). */
export const COMMUNICATION_MATRIX_AUTOMATION_BINDINGS: readonly {
  direction: CommunicationMatrixDirection;
  producers: readonly ("A1" | "A2" | "A3" | "A4" | "A5")[];
  notes: string;
}[] = [
  {
    direction: "A",
    producers: ["A1", "A3"],
    notes: "Platform→APP lifecycle/commercial intents via A3 handlers; send disarmed.",
  },
  {
    direction: "B",
    producers: ["A3"],
    notes: "Support/VoC sealed evidence #962 — no replay; contact-form only for public.",
  },
  {
    direction: "C",
    producers: ["A3"],
    notes: "Growth Partner plane separate from merchant sellers.",
  },
  {
    direction: "D",
    producers: ["A1", "A3"],
    notes: "Seller lifecycle from A1 journey events; TCM scoped to program_id.",
  },
  {
    direction: "E",
    producers: ["A2", "A3", "A5"],
    notes: "Shared notifications + booking/ops intents; Presence for ops alerts.",
  },
  {
    direction: "F",
    producers: ["A3"],
    notes: "Plane isolation policy — enforced in direct-message-planes.",
  },
];
