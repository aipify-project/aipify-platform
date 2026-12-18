import assert from "node:assert/strict";
import { test } from "node:test";
import {
  describeAdminNotifyConfiguration,
  maskNotifyEmail,
  parseConfiguredNotifyEmails,
  resolveSellerAdminNotifyRecipients,
} from "./admin-notify-settings";
import { isSuccessfulAdminNotification, recordSellerEmailDeliveryEvent } from "./delivery-history";
import { buildSellerApplicationAdminHref } from "./platform-notification";

test("parseConfiguredNotifyEmails dedupes and rejects invalid", () => {
  assert.deepEqual(parseConfiguredNotifyEmails("a@example.com, a@example.com; b@example.com"), [
    "a@example.com",
    "b@example.com",
  ]);
  assert.deepEqual(parseConfiguredNotifyEmails("not-an-email"), []);
});

test("aipify public uses platform communication center config only", () => {
  const resolved = resolveSellerAdminNotifyRecipients({
    programKind: "aipify_public",
    platformCommunicationCenterRaw: "ops@example.com",
    recruitingCompanyNotifyEmails: "customer-ops@example.com",
  });
  assert.equal(resolved.source, "platform_communication_center");
  assert.deepEqual(resolved.emails, ["ops@example.com"]);
});

test("customer-owned never falls back to Aipify platform env list", () => {
  const resolved = resolveSellerAdminNotifyRecipients({
    programKind: "customer_owned",
    platformCommunicationCenterRaw: "aipify-ops@example.com",
    recruitingCompanyNotifyEmails: "",
  });
  assert.equal(resolved.source, "none");
  assert.deepEqual(resolved.emails, []);
});

test("customer-owned uses recruiting company settings", () => {
  const resolved = resolveSellerAdminNotifyRecipients({
    programKind: "customer_owned",
    recruitingCompanyNotifyEmails: "merchant-admin@customer.example",
  });
  assert.equal(resolved.source, "recruiting_company_settings");
  assert.deepEqual(resolved.emails, ["merchant-admin@customer.example"]);
});

test("no_recipients is never a successful admin notification", () => {
  assert.equal(isSuccessfulAdminNotification("no_recipients", 0), false);
  assert.equal(isSuccessfulAdminNotification("accepted", 0), false);
  assert.equal(isSuccessfulAdminNotification("accepted", 1), true);
});

test("delivery history protects duplicates by idempotency key", () => {
  const first = recordSellerEmailDeliveryEvent({
    kind: "application_received",
    status: "accepted",
    idempotencyKey: "idem-test-unique-1",
    recipientCount: 1,
    providerId: "re_1",
  });
  const second = recordSellerEmailDeliveryEvent({
    kind: "application_received",
    status: "accepted",
    idempotencyKey: "idem-test-unique-1",
    recipientCount: 1,
  });
  assert.equal(first.duplicateProtected, false);
  assert.equal(second.duplicateProtected, true);
  assert.equal(second.providerId, "re_1");
});

test("admin href deep-links to sellers application", () => {
  assert.equal(
    buildSellerApplicationAdminHref("AIP-000099"),
    "/platform/sellers?application=AIP-000099",
  );
});

test("maskNotifyEmail never returns full local part", () => {
  const masked = maskNotifyEmail("svein@example.com");
  assert.match(masked, /^sv\*\*\*@example\.com$/);
  assert.equal(describeAdminNotifyConfiguration({
    emails: ["svein@example.com"],
    source: "platform_communication_center",
    programKind: "aipify_public",
  }).configured, true);
});
