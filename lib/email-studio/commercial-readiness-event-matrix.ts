/**
 * Agent 3 Commercial Readiness — Email Studio event/template matrix.
 * Maps required commercial communication events to existing Sales Partner templates.
 * Does not invent producers; send remains fail-closed without separate owner YES.
 */

import {
  SALES_PARTNER_EMAIL_TEMPLATES,
  type SalesPartnerEmailTemplateDefinition,
  type SalesPartnerEmailTemplateStatus,
} from "@/lib/sales-partner-commercial-product/email-templates";

export type CommercialReadinessEmailEventId =
  | "application_received"
  | "application_admin_notification"
  | "application_approved"
  | "application_rejected"
  | "welcome_invite"
  | "learning_material_published"
  | "product_publication"
  | "sale_registered"
  | "commission_earned"
  | "settlement_available"
  | "payout_confirmed"
  | "purchase_payment_receipt"
  | "failed_payment";

export type CommercialReadinessEmailMatrixRow = {
  eventId: CommercialReadinessEmailEventId;
  briefLabel: string;
  templateKey: string | null;
  templateStatus: SalesPartnerEmailTemplateStatus | "missing_template";
  producerOwnership: "agent1" | "agent2" | "agent3" | "stripe_external" | "unassigned";
  sendGate: "fail_closed_until_yes" | "blocked_missing_producer" | "blocked_external_owner";
  notes: string;
};

function templateByKey(key: string): SalesPartnerEmailTemplateDefinition | null {
  return SALES_PARTNER_EMAIL_TEMPLATES.find((row) => row.key === key) ?? null;
}

function row(
  eventId: CommercialReadinessEmailEventId,
  briefLabel: string,
  templateKey: string | null,
  producerOwnership: CommercialReadinessEmailMatrixRow["producerOwnership"],
  sendGate: CommercialReadinessEmailMatrixRow["sendGate"],
  notes: string,
): CommercialReadinessEmailMatrixRow {
  const template = templateKey ? templateByKey(templateKey) : null;
  return {
    eventId,
    briefLabel,
    templateKey,
    templateStatus: template?.status ?? "missing_template",
    producerOwnership,
    sendGate,
    notes,
  };
}

/** Authoritative matrix for RESULT / owner QA — not a claim of LIVE inbox delivery. */
export const COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX: readonly CommercialReadinessEmailMatrixRow[] = [
  row(
    "application_received",
    "Application received (applicant)",
    "partner_application_received",
    "agent2",
    "fail_closed_until_yes",
    "Template exists; producer is Agent 2 application lifecycle.",
  ),
  row(
    "application_admin_notification",
    "Application admin notification",
    "new_partner_application",
    "agent2",
    "fail_closed_until_yes",
    "Tenant admin alert when a new seller application arrives.",
  ),
  row(
    "application_approved",
    "Application approved",
    "partner_application_approved",
    "agent2",
    "fail_closed_until_yes",
    "Prior controlled test-send YES targeted this template only — not proof of full matrix.",
  ),
  row(
    "application_rejected",
    "Application rejected",
    "partner_application_rejected",
    "agent2",
    "fail_closed_until_yes",
    "Template render-ready when flow exists; no mass send.",
  ),
  row(
    "welcome_invite",
    "Welcome / invite",
    "partner_welcome",
    "agent2",
    "fail_closed_until_yes",
    "Also partner_invited / employee_invitation for invite paths.",
  ),
  row(
    "learning_material_published",
    "Learning / material publication",
    "marketing_material_published",
    "agent3",
    "blocked_missing_producer",
    "Shared marketing publish notification is Presence-first; email optional when flow exists.",
  ),
  row(
    "product_publication",
    "Product publication",
    null,
    "unassigned",
    "blocked_missing_producer",
    "No dedicated product-publication email template — do not invent; coordinate Agent 1 catalog events.",
  ),
  row(
    "sale_registered",
    "Sale registered",
    "sale_registered",
    "agent1",
    "fail_closed_until_yes",
    "Render-ready template; conversion producer owned with Agent 1 attribution contracts.",
  ),
  row(
    "commission_earned",
    "Commission earned",
    "commission_earned",
    "agent1",
    "fail_closed_until_yes",
    "Required template; ledger producer is Agent 1.",
  ),
  row(
    "settlement_available",
    "Settlement available",
    "payout_action_required",
    "agent1",
    "fail_closed_until_yes",
    "Closest existing template; no separate settlement_available key — do not duplicate Stripe.",
  ),
  row(
    "payout_confirmed",
    "Payout confirmed",
    "commission_paid",
    "agent1",
    "fail_closed_until_yes",
    "Maps to commission_paid; payout execution remains Agent 1 YES-gated.",
  ),
  row(
    "purchase_payment_receipt",
    "Purchase / payment receipt / invoice",
    "invoice_receipt",
    "stripe_external",
    "blocked_external_owner",
    "Stripe owns payment receipts — Aipify must not duplicate Stripe/Aipify receipts.",
  ),
  row(
    "failed_payment",
    "Failed payment",
    "subscription_payment_failed",
    "agent1",
    "fail_closed_until_yes",
    "Depends Agent 1 billing; buyer recovery uses payment_recovery.",
  ),
];

export function summarizeCommercialReadinessEmailMatrix(): {
  total: number;
  withTemplate: number;
  missingTemplate: number;
  failClosedUntilYes: number;
  blockedMissingProducer: number;
  blockedExternalOwner: number;
} {
  const rows = COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX;
  return {
    total: rows.length,
    withTemplate: rows.filter((r) => r.templateKey).length,
    missingTemplate: rows.filter((r) => !r.templateKey).length,
    failClosedUntilYes: rows.filter((r) => r.sendGate === "fail_closed_until_yes").length,
    blockedMissingProducer: rows.filter((r) => r.sendGate === "blocked_missing_producer").length,
    blockedExternalOwner: rows.filter((r) => r.sendGate === "blocked_external_owner").length,
  };
}
