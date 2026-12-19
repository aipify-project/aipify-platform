import assert from "node:assert/strict";
import {
  isMissingInviteDeliveryPersistRpc,
  isSalesPartnerInviteDeliveryStatus,
  nextInviteDeliveryStatusAfterSend,
} from "./seller-invite-delivery-persist";

assert.equal(isSalesPartnerInviteDeliveryStatus("not_sent"), true);
assert.equal(isSalesPartnerInviteDeliveryStatus("sent"), true);
assert.equal(isSalesPartnerInviteDeliveryStatus("delivered"), false);
assert.equal(nextInviteDeliveryStatusAfterSend(true), "sent");
assert.equal(nextInviteDeliveryStatusAfterSend(false), "failed");
assert.equal(
  isMissingInviteDeliveryPersistRpc(
    "Could not find the function public.record_sales_partner_seller_invitation_delivery",
  ),
  true,
);
assert.equal(isMissingInviteDeliveryPersistRpc("Unauthorized"), false);

console.log("seller-invite-delivery-persist.contract.test.ts: ok");
