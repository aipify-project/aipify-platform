/**
 * Agent 4 → Agent 3 outbox mapping. No parallel mailer. No send.
 */

import { SALES_PARTNER_EMAIL_TEMPLATES } from "./email-templates";
import {
  SELLER_COMM_EMAIL_EVENTS,
  SELLER_COMM_EMAIL_TRANSPORT_ALLOWED,
  type SellerCommEmailEvent,
} from "@/lib/seller-communication/shared-email-events";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

export const SALES_PARTNER_EMAIL_OUTBOX_OWNER = "existing_core_outbox" as const;

/** Only these template keys have a live Agent 3 shared event today. Others stay hints. */
export const SALES_PARTNER_AGENT3_EVENT_BY_TEMPLATE: Partial<
  Record<string, SellerCommEmailEvent>
> = {
  announcement_published: "seller_announcement_published",
  message_received: "seller_message_received",
};

export type SalesPartnerOutboxHandoff = {
  templateKey: string;
  coreEventHint: string;
  agent3Event: SellerCommEmailEvent | null;
  required: boolean;
  transportAllowed: false;
  outboxOwner: typeof SALES_PARTNER_EMAIL_OUTBOX_OWNER;
};

export function listSalesPartnerOutboxHandoffs(): SalesPartnerOutboxHandoff[] {
  return SALES_PARTNER_EMAIL_TEMPLATES.map((template) => ({
    templateKey: template.key,
    coreEventHint: template.coreEventHint,
    agent3Event: SALES_PARTNER_AGENT3_EVENT_BY_TEMPLATE[template.key] ?? null,
    required: template.required,
    transportAllowed: false,
    outboxOwner: SALES_PARTNER_EMAIL_OUTBOX_OWNER,
  }));
}

export function assertSalesPartnerEmailTransportClosed(): void {
  if (SELLER_COMM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("seller_comm_email_transport_unexpectedly_open");
  }
  // Shared transport master may be open for held enqueue; provider send must stay disarmed.
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED) {
    throw new Error("shared_system_email_provider_send_unexpectedly_armed");
  }
}

export function assertAgent3SellerEventsCovered(): void {
  for (const event of SELLER_COMM_EMAIL_EVENTS) {
    const mapped = Object.values(SALES_PARTNER_AGENT3_EVENT_BY_TEMPLATE).includes(event);
    if (!mapped) {
      throw new Error(`agent3_event_unmapped:${event}`);
    }
  }
}

/** Named recipient Staging test plan — execute only after exact YES. */
export const SALES_PARTNER_EMAIL_STAGING_TEST_PLAN = {
  massSendForbidden: true,
  newUsersForbidden: true,
  noNewLoginAttempts: true,
  recipient: "owner_approved_address_only",
  transport: "existing_core_outbox",
  steps: [
    "Preview template via POST /api/app/sales-partner/email/preview",
    "Confirm Product of Aipify footer (utm_source=aipify_product, utm_medium=email, utm_campaign=product_of_aipify, utm_content=template key)",
    "Owner YES: AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES with exact recipient",
    "Single send to owner-approved address via Core outbox — no mass send, no new users",
    "Record transport accept id as evidence — never claim delivered without provider evidence",
    "Production send remains closed until AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.SEND.YES",
  ],
} as const;
