import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const src = fs.readFileSync(
  path.join(process.cwd(), "lib/certified-sales-partner/academy/publish-notification.ts"),
  "utf8",
);

test("publish notification reuses presence notifications and skips platform blast until fanout SQL", () => {
  assert.match(src, /notify_academy_course_published/);
  assert.match(src, /record_presence_notification/);
  assert.match(src, /issuerKind === "platform"/);
  assert.match(src, /idempotency_key/);
  assert.doesNotMatch(src, /sendEmail|sms|push/i);
});
