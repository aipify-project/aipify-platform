import assert from "node:assert/strict";
import {
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256,
} from "./constants";
import {
  assertCommissionPaidEvidence,
  assertInvoiceEvidence,
  buildSalesPartnerEmailIdempotencyKey,
  listSalesPartnerEmailLibrary,
  prepareSalesPartnerEmailDispatch,
  salesPartnerEmailSendGates,
} from "./email-engine";
import { defaultSalesPartnerWhiteLabel } from "./white-label";
import { salesPartnerAttributionPersistenceStatus } from "./attribution-persistence";
import {
  assertAgent3SellerEventsCovered,
  assertSalesPartnerEmailTransportClosed,
  listSalesPartnerOutboxHandoffs,
  SALES_PARTNER_EMAIL_STAGING_TEST_PLAN,
} from "./email-outbox-contract";
import { SALES_PARTNER_EMAIL_COPY } from "./email-i18n";

assert.equal(SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED, false);
assert.match(SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256, /^[a-f0-9]{64}$/);
assert.equal(salesPartnerEmailSendGates().productionSend, false);
assert.equal(salesPartnerEmailSendGates().stagingSend, false);
assert.equal(salesPartnerAttributionPersistenceStatus().writePath, "blocked");

const library = listSalesPartnerEmailLibrary();
assert.ok(library.length >= 25);
for (const key of [
  "invoice_receipt",
  "payment_recovery",
  "employee_invitation",
  "employee_invitation_accepted",
  "commission_paid",
  "partner_welcome",
]) {
  assert.ok(library.some((t) => t.key === key), `missing template ${key}`);
}

assert.equal(
  assertCommissionPaidEvidence("commission_paid", { kind: "preview" }),
  false,
);
assert.equal(
  assertCommissionPaidEvidence("commission_paid", {
    kind: "settlement",
    settlementId: "set_1",
    confirmedPaidAt: "2026-01-01T00:00:00.000Z",
  }),
  true,
);
assert.equal(
  assertInvoiceEvidence("invoice_receipt", { kind: "preview" }),
  false,
);
assert.equal(
  assertInvoiceEvidence("invoice_receipt", {
    kind: "billing",
    invoiceId: "inv_1",
    source: "agent1_sor",
  }),
  true,
);

const branding = defaultSalesPartnerWhiteLabel("Example Co", "Partners");
const blockedPaid = prepareSalesPartnerEmailDispatch({
  templateKey: "commission_paid",
  locale: "en",
  branding,
  recipientHash: "r1",
  organizationIdHash: "orghash",
  programKey: "tenant_commercial",
  eventId: "evt1",
  entityId: "ent1",
  evidence: { kind: "preview" },
});
assert.equal(blockedPaid.ok, false);
if (!blockedPaid.ok) assert.equal(blockedPaid.reason, "missing_settlement_evidence");

const okPaid = prepareSalesPartnerEmailDispatch({
  templateKey: "commission_paid",
  locale: "en",
  branding,
  recipientHash: "r1",
  organizationIdHash: "orghash",
  programKey: "tenant_commercial",
  eventId: "evt1",
  entityId: "ent1",
  ctaHref: "/app/sales-partner/commissions",
  evidence: {
    kind: "settlement",
    settlementId: "set_1",
    confirmedPaidAt: "2026-01-01T00:00:00.000Z",
  },
});
assert.equal(okPaid.ok, true);
if (okPaid.ok) {
  assert.equal(okPaid.deliveryStatus, "preview_only");
  assert.equal(okPaid.mode, "preview");
  assert.match(okPaid.rendered.html, /Product of Aipify/);
}

const invoice = prepareSalesPartnerEmailDispatch({
  templateKey: "invoice_receipt",
  locale: "no",
  branding,
  recipientHash: "r2",
  organizationIdHash: "orghash",
  programKey: "tenant_commercial",
  eventId: "evt2",
  entityId: "ent2",
  evidence: { kind: "billing", invoiceId: "inv_1", source: "agent1_sor" },
});
assert.equal(invoice.ok, false);
if (!invoice.ok) assert.equal(invoice.reason, "stripe_owned_template");

const keyA = buildSalesPartnerEmailIdempotencyKey({
  organizationIdHash: "orghash",
  programKey: "tenant_commercial",
  eventId: "evt1",
  entityId: "ent1",
  recipientHash: "r1",
  templateKey: "commission_paid",
});
const keyB = buildSalesPartnerEmailIdempotencyKey({
  organizationIdHash: "orghash",
  programKey: "tenant_commercial",
  eventId: "evt1",
  entityId: "ent1",
  recipientHash: "r1",
  templateKey: "commission_paid",
});
assert.equal(keyA, keyB);

assertSalesPartnerEmailTransportClosed();
assertAgent3SellerEventsCovered();
const handoffs = listSalesPartnerOutboxHandoffs();
assert.ok(handoffs.length >= 25);
assert.ok(handoffs.every((row) => row.transportAllowed === false));
assert.equal(
  handoffs.find((row) => row.templateKey === "message_received")?.agent3Event,
  "seller_message_received",
);
assert.equal(SALES_PARTNER_EMAIL_STAGING_TEST_PLAN.massSendForbidden, true);
assert.equal(SALES_PARTNER_EMAIL_STAGING_TEST_PLAN.noNewLoginAttempts, true);

for (const [key, copy] of Object.entries(SALES_PARTNER_EMAIL_COPY)) {
  for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
    assert.ok(copy.subject[locale]?.trim(), `${key} ${locale} subject`);
    assert.ok(copy.intro[locale]?.trim(), `${key} ${locale} intro`);
  }
  assert.notEqual(copy.subject.pl, copy.subject.en, `${key} pl subject`);
}

if (okPaid.ok) {
  assert.match(okPaid.rendered.html, /utm_source=aipify_product/);
  assert.match(okPaid.rendered.html, /utm_medium=email/);
  assert.match(okPaid.rendered.html, /utm_campaign=product_of_aipify/);
}

console.log("sales-partner-commercial-product/email-engine.test.ts: ok");
