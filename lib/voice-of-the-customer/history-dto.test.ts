import assert from "node:assert/strict";
import {
  buildVocHistoryDeepLink,
  buildVocSubmitIdempotencyKey,
  escapeVocReplyForSafeText,
  toVocFeedbackHistoryItemDto,
} from "./history-dto";

assert.equal(escapeVocReplyForSafeText('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
assert.equal(buildVocHistoryDeepLink(" ab-cd "), "/app?feedback=ab-cd");

const dto = toVocFeedbackHistoryItemDto({
  id: "f1",
  feedback_type: "bug_report",
  title: "Title",
  description: "Body",
  priority: "medium",
  wants_response: true,
  workflow_status: "new",
  customer_status: "received",
  submitted_at: "2026-11-29T12:00:00.000Z",
  admin_reply_text: null,
  admin_replied_at: null,
});
assert.equal(dto.adminReplyText, "");
assert.equal(dto.adminRepliedAt, "");
assert.equal(dto.deepLinkPath, "/app?feedback=f1");
assert.equal(dto.wantsResponse, true);

const replied = toVocFeedbackHistoryItemDto({
  ...{
    id: "f1",
    feedback_type: "bug_report" as const,
    title: "Title",
    description: "Body",
    priority: "medium" as const,
    wants_response: true,
    workflow_status: "new" as const,
    customer_status: "received" as const,
    submitted_at: "2026-11-29T12:00:00.000Z",
  },
  admin_reply_text: "Thanks <b>ok</b>",
  admin_replied_at: "2026-11-29T13:00:00.000Z",
});
assert.equal(replied.adminReplyText, "Thanks &lt;b&gt;ok&lt;/b&gt;");
assert.equal(replied.adminRepliedAt, "2026-11-29T13:00:00.000Z");

const k1 = buildVocSubmitIdempotencyKey({
  actorRef: "u1",
  companyId: "c1",
  title: "Same",
  description: "Body",
  clientNonce: "n1",
});
const k2 = buildVocSubmitIdempotencyKey({
  actorRef: "u1",
  companyId: "c1",
  title: "Same",
  description: "Body",
  clientNonce: "n1",
});
assert.equal(k1, k2);
assert.match(k1, /^voc-submit:/);

console.log("history-dto.test.ts: ok");
