import assert from "node:assert/strict";
import { decideSupportInboundAdminNotify } from "./inbound-admin-notify";

assert.equal(
  decideSupportInboundAdminNotify({
    visibility: "customer_visible",
    ticketStatus: "waiting_for_customer",
    body: "Hello",
  }).notify,
  true,
);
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
