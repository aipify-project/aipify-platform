import assert from "node:assert/strict";
import {
  assertVocReplyEmailNotSent,
  prepareVocAdminReply,
  sanitizeVocAdminReplyText,
} from "./reply-notification-contract";

assert.equal(sanitizeVocAdminReplyText("  hello  "), "hello");

assert.equal(
  prepareVocAdminReply({
    feedbackId: "f1",
    adminActorRef: "admin-1",
    recipientRef: "user-1",
    tenantBrandKey: "tenant",
    locale: "en",
    wantsResponse: false,
    replyText: "Thanks",
  }).ok,
  false,
);

const blocked = prepareVocAdminReply({
  feedbackId: "11111111-1111-1111-1111-111111111111",
  adminActorRef: "admin-1",
  recipientRef: "user-1",
  tenantBrandKey: "tenant",
  locale: "no",
  wantsResponse: true,
  replyText: "We reviewed your feedback.",
});
assert.equal(blocked.ok, true);
if (blocked.ok) {
  assert.equal(blocked.persistenceReady, false);
  assert.equal(blocked.notification.deliveryAllowed, false);
  assert.equal(blocked.notification.event, "feedback_admin_reply");
  assert.equal(blocked.notification.state, "suppressed");
}

assert.doesNotThrow(() => assertVocReplyEmailNotSent());
console.log("reply-notification-contract.test.ts: ok");
