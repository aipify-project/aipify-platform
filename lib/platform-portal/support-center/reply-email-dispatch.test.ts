import assert from "node:assert/strict";
import {
  diagnoseSupportReplyEmailFailure,
  dispatchSupportReplyCustomerEmail,
  resolveSupportReplyRecipientEmail,
} from "./reply-email-dispatch";

async function main() {
  const unresolved = await resolveSupportReplyRecipientEmail({
    ticketId: "00000000-0000-4000-8000-000000000001",
  });
  assert.equal(unresolved.email, null);
  assert.equal(unresolved.source, "unresolved");

  const explicit = await resolveSupportReplyRecipientEmail({
    ticketId: "00000000-0000-4000-8000-000000000001",
    explicitEmail: "  Guest@Example.com ",
  });
  assert.equal(explicit.email, "guest@example.com");
  assert.equal(explicit.source, "explicit");

  const fromItem = await resolveSupportReplyRecipientEmail({
    ticketId: "00000000-0000-4000-8000-000000000001",
    ticketItem: { contact_email: "person@customer.example" },
  });
  assert.equal(fromItem.email, "person@customer.example");

  const dispatch = await dispatchSupportReplyCustomerEmail({
    ticketId: "00000000-0000-4000-8000-000000000001",
    ticketNumber: "SUP-TEST",
    messageId: "00000000-0000-4000-8000-000000000099",
    replyBody: "Hello from Support.",
    recipientEmail: "guest@example.com",
    includeGuestReplyToken: true,
  });
  assert.equal(dispatch.attempted, true);
  assert.equal(dispatch.deliveryStatus, "blocked_gate_off");
  assert.equal(dispatch.emailStatus, "not_sent");
  assert.equal(dispatch.providerMessageId, null);

  const diagnosis = diagnoseSupportReplyEmailFailure({
    inboxPersisted: true,
    emailDispatch: dispatch,
  });
  assert.equal(diagnosis.customerEmailDelivery, "fail");
  assert.ok(
    diagnosis.rootCauses.includes("SUPPORT_EMAIL_TRANSPORT_ENABLED_or_DELIVERY_LIVE_off"),
  );

  console.log("reply-email-dispatch.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
