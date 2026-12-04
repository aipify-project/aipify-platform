/**
 * Agent 4 coordinates Agent 3 communication contracts — does not build a parallel engine.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertAgent3SellerEventsCovered,
  assertSalesPartnerEmailTransportClosed,
  listSalesPartnerOutboxHandoffs,
  SALES_PARTNER_EMAIL_OUTBOX_OWNER,
} from "./email-outbox-contract";
import {
  SELLER_COMM_EMAIL_EVENTS,
  SELLER_COMM_EMAIL_TRANSPORT_ALLOWED,
} from "@/lib/seller-communication/shared-email-events";
import {
  SHARED_MARKETING_PRESENCE_EVENT_TYPE,
  partitionNoticesByProgram,
} from "@/lib/shared-marketing/presence-notification-adapter";
import { planTenantSellerMessageNotifications } from "@/lib/tenant-seller-messages/notification-plan";
import { TENANT_SELLER_MESSAGES_PLANE } from "@/lib/tenant-seller-messages/contract";
import { SELLER_JOURNEY_DOMAIN_OWNERS, SELLER_JOURNEY_ROUTES } from "./seller-journey-routes";

assert.equal(SELLER_COMM_EMAIL_TRANSPORT_ALLOWED, false);
assertSalesPartnerEmailTransportClosed();
assertAgent3SellerEventsCovered();
assert.equal(SALES_PARTNER_EMAIL_OUTBOX_OWNER, "existing_core_outbox");
assert.equal(SELLER_JOURNEY_DOMAIN_OWNERS.communication, "agent_3_contracts_agent_4_emit_only");

const handoffs = listSalesPartnerOutboxHandoffs();
assert.ok(handoffs.length > 0);
for (const row of handoffs) {
  assert.equal(row.transportAllowed, false);
  assert.equal(row.outboxOwner, "existing_core_outbox");
}
for (const event of SELLER_COMM_EMAIL_EVENTS) {
  assert.ok(handoffs.some((h) => h.agent3Event === event), `missing handoff for ${event}`);
}

assert.equal(SHARED_MARKETING_PRESENCE_EVENT_TYPE, "shared_marketing_package_published");
assert.equal(TENANT_SELLER_MESSAGES_PLANE, "tenant_commercial");

const messagePlan = planTenantSellerMessageNotifications({
  event: "message_received",
  messageId: "msg_fixture",
  programId: "prog_fixture",
  ownerTenantId: "org_fixture",
  recipients: [
    {
      userId: "user_a",
      programId: "prog_fixture",
      ownerTenantId: "org_fixture",
      status: "active",
      preferredLocale: "no",
    },
  ],
  emailRequested: true,
});
assert.equal(messagePlan.ok, false);
if (!messagePlan.ok) assert.equal(messagePlan.reason, "email_not_authorized");

const partitioned = partitionNoticesByProgram([
  {
    eventType: "shared_marketing.package_published",
    locale: "en",
    deepLinkPath: "/app/sales-partner/marketing",
    dedupeKey: "a",
    programKind: "tenant_commercial",
    ownerTenantId: "org_a",
    sellerId: "s1",
    unread: true,
    sound: false,
    email: false,
  },
  {
    eventType: "shared_marketing.package_published",
    locale: "en",
    deepLinkPath: "/platform/sellers/materials",
    dedupeKey: "b",
    programKind: "growth_partners_csp",
    ownerTenantId: "org_b",
    sellerId: "s2",
    unread: true,
    sound: false,
    email: false,
  },
]);
assert.equal(partitioned.tenant_commercial?.length, 1);
assert.equal(partitioned.growth_partners_csp?.length, 1);

assert.equal(SELLER_JOURNEY_ROUTES.communicationMessages, "/app/sales-partner/messages");
assert.notEqual(
  SELLER_JOURNEY_ROUTES.marketingMaterials,
  SELLER_JOURNEY_ROUTES.growthPartnersMaterials,
);

// No parallel mailer / communication engine under Agent 4 APP commercial libs.
const commercialMessages = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerCommercialMessagesPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(commercialMessages, /nodemailer|sendgrid|resend\.emails\.send/i);
assert.match(commercialMessages, /tenant|message|program/i);

console.log("agent3-communication-coordination: ok");
