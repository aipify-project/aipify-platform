/**
 * Agent 4 → Agent 3 outbox mapping. No parallel mailer. No send.
 */

import { SALES_PARTNER_EMAIL_TEMPLATES } from "./email-templates";
import { SELLER_COMM_EMAIL_TRANSPORT_ALLOWED } from "@/lib/seller-communication/shared-email-events";

export const SALES_PARTNER_EMAIL_OUTBOX_OWNER = "existing_core_outbox" as const;

export type SalesPartnerOutboxHandoff = {
  templateKey: string;
  coreEventHint: string;
  required: boolean;
  transportAllowed: false;
  outboxOwner: typeof SALES_PARTNER_EMAIL_OUTBOX_OWNER;
};

export function listSalesPartnerOutboxHandoffs(): SalesPartnerOutboxHandoff[] {
  return SALES_PARTNER_EMAIL_TEMPLATES.map((template) => ({
    templateKey: template.key,
    coreEventHint: template.coreEventHint,
    required: template.required,
    transportAllowed: false,
    outboxOwner: SALES_PARTNER_EMAIL_OUTBOX_OWNER,
  }));
}

export function assertSalesPartnerEmailTransportClosed(): void {
  if (SELLER_COMM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("seller_comm_email_transport_unexpectedly_open");
  }
}

/** Named recipient Staging test plan — execute only after exact YES. */
export const SALES_PARTNER_EMAIL_STAGING_TEST_PLAN = {
  massSendForbidden: true,
  newUsersForbidden: true,
  recipient: "owner_approved_address_only",
  steps: [
    "Preview template via POST /api/app/sales-partner/email/preview",
    "Confirm Product of Aipify footer and escaped HTML",
    "Owner YES: AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES",
    "Single send to owner-approved address via Core outbox",
    "Record transport accept id as evidence — never claim delivered without provider evidence",
    "Production send remains closed until separate Production YES",
  ],
} as const;
