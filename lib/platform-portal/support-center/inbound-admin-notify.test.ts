import assert from "node:assert/strict";
import { decideSupportInboundAdminNotify } from "./inbound-admin-notify";

const openNotify = decideSupportInboundAdminNotify({
  visibility: "customer_visible",
  ticketStatus: "waiting_for_customer",
  body: "Hello",
});
assert.equal(openNotify.notify, true);
if (openNotify.notify) {
  // Email follows SUPPORT_EMAIL_* gates (false in unit process by default).
  assert.equal(typeof openNotify.email, "boolean");
}
assert.equal(
  decideSupportInboundAdminNotify({
    visibility: "internal_note",
    ticketStatus: "open",
    body: "secret",
  }).notify,
  false,
);
assert.equal(
  decideSupportInboundAdminNotify({
    visibility: "customer_visible",
    ticketStatus: "closed",
    body: "Hello",
  }).notify,
  false,
);

console.log("inbound-admin-notify.test.ts: ok");
