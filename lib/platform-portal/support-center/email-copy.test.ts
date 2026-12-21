import assert from "node:assert/strict";
import {
  buildSupportEmailSubject,
  buildSupportIntakeCustomerBody,
  getSupportEmailCopy,
  resolveSupportEmailCopyLocale,
  resolveSupportEmailDeliveryLocale,
} from "./email-copy";

assert.equal(resolveSupportEmailCopyLocale("nb-NO"), "no");
assert.equal(resolveSupportEmailCopyLocale("de"), null);
assert.equal(getSupportEmailCopy("de"), null);
assert.equal(resolveSupportEmailDeliveryLocale(null), "en");
assert.equal(resolveSupportEmailDeliveryLocale(""), "en");
assert.equal(resolveSupportEmailDeliveryLocale("nb-NO"), "no");
assert.equal(resolveSupportEmailDeliveryLocale("de"), null);

assert.equal(
  buildSupportEmailSubject("public-reply-to-customer", "SUP-1", "en"),
  "Aipify Support — update on SUP-1",
);
assert.equal(
  buildSupportEmailSubject("public-reply-to-customer", "SUP-1", "no"),
  "Aipify kundeservice — oppdatering om SUP-1",
);
assert.equal(buildSupportEmailSubject("public-reply-to-customer", "SUP-1", "de"), null);

const norwegian = buildSupportIntakeCustomerBody({
  locale: "no",
  name: "Kari",
  ticketNumber: "SUP-1",
  subject: "Innlogging",
});
assert.ok(norwegian);
assert.match(norwegian, /Hei Kari/);
assert.match(norwegian, /SUP-1/);
assert.doesNotMatch(norwegian, /We received|Hello,/);
assert.equal(
  buildSupportIntakeCustomerBody({
    locale: "de",
    name: "Kari",
    ticketNumber: "SUP-1",
  }),
  null,
);

console.log("email-copy.test.ts: ok");
