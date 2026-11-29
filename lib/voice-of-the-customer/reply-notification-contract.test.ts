import assert from "node:assert/strict";
import {
  assertVocReplyEmailNotSent,
  prepareVocAdminReply,
  sanitizeVocAdminReplyText,
  VOC_CORE_REPLY_READY,
  VOC_REPLY_ACTION,
  VOC_REPLY_SCHEMA_CANDIDATE,
} from "./reply-notification-contract";

assert.equal(sanitizeVocAdminReplyText("  hello  "), "hello");
assert.equal(VOC_REPLY_ACTION, "reply_customer");
assert.equal(VOC_CORE_REPLY_READY, true);
assert.equal(
  VOC_REPLY_SCHEMA_CANDIDATE.sha256,
  "3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2",
);

assert.equal(
  prepareVocAdminReply({
    feedbackId: "f1",
    adminActorRef: "admin-1",
    recipientRef: "user-1",
    tenantBrandKey: "tenant",
    locale: "en",
    wantsResponse: true,
    replyText: "Thanks",
    coreReplyReady: false,
  }).ok,
  false,
);

const ready = prepareVocAdminReply({
  feedbackId: "11111111-1111-1111-1111-111111111111",
  adminActorRef: "admin-1",
  recipientRef: "user-1",
  tenantBrandKey: "tenant",
  locale: "no",
  wantsResponse: true,
  replyText: "We reviewed your feedback.",
});
assert.equal(ready.ok, true);
if (ready.ok) {
  assert.equal(ready.persistenceReady, true);
  assert.equal(ready.rpcPayload.action, "reply_customer");
  assert.equal(ready.notification.deliveryAllowed, false);
  assert.equal(ready.notification.state, "suppressed");
}

assert.doesNotThrow(() => assertVocReplyEmailNotSent());
console.log("reply-notification-contract.test.ts: ok");
