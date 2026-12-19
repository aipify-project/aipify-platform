/**
 * Production invite transport stays fail-closed without env gates.
 * Staging gates on Production must never arm send.
 */
import assert from "node:assert/strict";
import {
  isSalesPartnerInviteProductionRecipientAllowed,
  isSalesPartnerInviteProductionTransportArmed,
  listSalesPartnerInviteProductionAllowedRecipients,
} from "./seller-invite-production-transport";
import { isSalesPartnerInviteStagingTransportArmed } from "./seller-invite-staging-transport";

delete process.env.AIPIFY_CORE_ENV;
delete process.env.AIPIFY_STAGING_MERCHANT_GATES;
delete process.env.SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED;
delete process.env.SALES_PARTNER_INVITE_EMAIL_TRANSPORT_STAGING;
delete process.env.SALES_PARTNER_EMAIL_PRODUCTION_SEND_ACTIVATED;
delete process.env.SALES_PARTNER_INVITE_EMAIL_TRANSPORT_PRODUCTION;
delete process.env.SALES_PARTNER_INVITE_PRODUCTION_ALLOWED_RECIPIENT;

assert.equal(isSalesPartnerInviteProductionTransportArmed(), false);
assert.equal(listSalesPartnerInviteProductionAllowedRecipients().length, 0);
assert.equal(isSalesPartnerInviteProductionRecipientAllowed("owner@example.com"), false);

process.env.AIPIFY_CORE_ENV = "production";
assert.equal(isSalesPartnerInviteProductionTransportArmed(), false);

process.env.SALES_PARTNER_EMAIL_PRODUCTION_SEND_ACTIVATED = "true";
process.env.SALES_PARTNER_INVITE_EMAIL_TRANSPORT_PRODUCTION = "true";
assert.equal(isSalesPartnerInviteProductionTransportArmed(), true);

process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
assert.equal(isSalesPartnerInviteProductionTransportArmed(), false);
assert.equal(isSalesPartnerInviteStagingTransportArmed(), false);

process.env.AIPIFY_STAGING_MERCHANT_GATES = "0";
process.env.SALES_PARTNER_INVITE_PRODUCTION_ALLOWED_RECIPIENT = "owner@example.com, second@example.com";
assert.deepEqual(listSalesPartnerInviteProductionAllowedRecipients(), [
  "owner@example.com",
  "second@example.com",
]);
assert.equal(isSalesPartnerInviteProductionRecipientAllowed("Owner@Example.com"), true);
assert.equal(isSalesPartnerInviteProductionRecipientAllowed("other@example.com"), false);

process.env.AIPIFY_CORE_ENV = "staging";
assert.equal(isSalesPartnerInviteProductionTransportArmed(), false);

console.log("seller-invite-production-transport.contract.test.ts: ok");
