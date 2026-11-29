import assert from "node:assert/strict";
import {
  assertNoDuplicatePaymentReceiptSend,
  resolveSalesPartnerEmailChannelOwner,
  SALES_PARTNER_EMAIL_CHANNEL_CONTRACT,
} from "./email-channel-ownership";

assert.equal(resolveSalesPartnerEmailChannelOwner("invoice_receipt"), "stripe");
assert.equal(resolveSalesPartnerEmailChannelOwner("partner_welcome"), "aipify_core");
assert.equal(resolveSalesPartnerEmailChannelOwner("commission_earned"), "aipify_core");
assert.equal(
  resolveSalesPartnerEmailChannelOwner("sales_partner_subscription_welcome"),
  "agent1_billing_gate",
);

assert.throws(() => assertNoDuplicatePaymentReceiptSend("invoice_receipt"));
assert.doesNotThrow(() => assertNoDuplicatePaymentReceiptSend("partner_welcome"));

assert.equal(SALES_PARTNER_EMAIL_CHANNEL_CONTRACT.transportAllowed, false);
assert.equal(SALES_PARTNER_EMAIL_CHANNEL_CONTRACT.productOfAipifyRequiredOnCoreMessages, true);
assert.equal(SALES_PARTNER_EMAIL_CHANNEL_CONTRACT.stripeBrandColor, "#7355E7");
