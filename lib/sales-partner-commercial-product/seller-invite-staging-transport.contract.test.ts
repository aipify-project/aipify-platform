/**
 * Staging invite transport stays fail-closed without env gates.
 */
import assert from "node:assert/strict";
import {
  isSalesPartnerInviteStagingRecipientAllowed,
  isSalesPartnerInviteStagingTransportArmed,
  resolveSalesPartnerInviteStagingAllowedRecipient,
  SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT,
} from "./seller-invite-staging-transport";

assert.equal(isSalesPartnerInviteStagingTransportArmed(), false);
assert.equal(
  resolveSalesPartnerInviteStagingAllowedRecipient(),
  SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT,
);
assert.equal(
  isSalesPartnerInviteStagingRecipientAllowed(SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT),
  true,
);
assert.equal(isSalesPartnerInviteStagingRecipientAllowed("svein@aipify.ai"), true);
assert.equal(isSalesPartnerInviteStagingRecipientAllowed("other@example.com"), false);

console.log("seller-invite-staging-transport.contract.test.ts: ok");
