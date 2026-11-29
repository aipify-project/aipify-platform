/**
 * APP history contract fixtures for Agent 3 admin reply — no Production writes.
 */
import assert from "node:assert/strict";
import { parseCustomerFeedbackHistory } from "./parse";

const withReply = {
  items: [
    {
      id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      feedback_type: "bug_report",
      title: "Checkout button unresponsive",
      description: "Tapping continue does nothing on mobile.",
      priority: "high",
      wants_response: true,
      workflow_status: "answered",
      customer_status: "answered",
      assigned_to: "",
      linked_phase: "",
      page_url: "/app/account/subscription",
      browser_info: "Safari",
      device_type: "mobile",
      attachment_url: "",
      company_id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      customer: "Customer",
      submitted_at: "2026-11-29T10:00:00.000Z",
      created_at: "2026-11-29T10:00:00.000Z",
      admin_reply_text: "Thanks — we reproduced this and a fix is in progress.",
      admin_replied_at: "2026-11-29T12:00:00.000Z",
    },
  ],
};

const withoutReply = {
  items: [
    {
      id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      feedback_type: "feature_request",
      title: "Dark mode",
      description: "Optional preference for darker surfaces.",
      priority: "low",
      wants_response: false,
      workflow_status: "new",
      customer_status: "received",
      submitted_at: "2026-11-28T09:00:00.000Z",
      created_at: "2026-11-28T09:00:00.000Z",
    },
  ],
};

{
  const parsed = parseCustomerFeedbackHistory(withReply);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0]?.id, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
  assert.equal(
    parsed.items[0]?.admin_reply_text,
    "Thanks — we reproduced this and a fix is in progress.",
  );
  assert.equal(parsed.items[0]?.admin_replied_at, "2026-11-29T12:00:00.000Z");
  assert.equal(parsed.items[0]?.wants_response, true);
}

{
  const parsed = parseCustomerFeedbackHistory(withoutReply);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0]?.admin_reply_text, "");
  assert.equal(parsed.items[0]?.admin_replied_at, "");
}

{
  const empty = parseCustomerFeedbackHistory({ items: [] });
  assert.equal(empty.items.length, 0);
}

{
  const bad = parseCustomerFeedbackHistory(null);
  assert.equal(bad.items.length, 0);
}

console.log("feedback-history-reply.fixture.test.ts: ok");
