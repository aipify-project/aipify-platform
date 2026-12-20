import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const src = fs.readFileSync(
  path.join(process.cwd(), "lib/certified-sales-partner/academy/publish-notification.ts"),
  "utf8",
);

test("publish notification uses Core fanout and fails closed without a client writer", () => {
  assert.match(src, /notify_academy_course_published/);
  assert.match(src, /Core derives issuer/);
  assert.match(src, /pending: true/);
  assert.doesNotMatch(src, /record_presence_notification/);
  assert.doesNotMatch(src, /sendEmail|sms|push/i);
});
