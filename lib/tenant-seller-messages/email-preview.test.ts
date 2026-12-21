import assert from "node:assert/strict";
import {
  previewTenantSellerEmail,
  TENANT_SELLER_EMAIL_SEND_ACTIVATED,
} from "./email-preview";

assert.equal(TENANT_SELLER_EMAIL_SEND_ACTIVATED, false);

const blockedPublic = previewTenantSellerEmail({
  templateKey: "message_received",
  locale: "en",
  companyDisplayName: "Acme",
  verifiedFrom: "support@aipify.ai",
  verifiedReplyTo: "ops@customer.example",
});
assert.equal(blockedPublic.ok, false);

const blockedCom = previewTenantSellerEmail({
  templateKey: "message_received",
  locale: "en",
  companyDisplayName: "Acme",
  verifiedFrom: "ops@aipify.com",
  verifiedReplyTo: "ops@customer.example",
});
assert.equal(blockedCom.ok, false);

const ok = previewTenantSellerEmail({
  templateKey: "announcement_published",
  locale: "no",
  companyDisplayName: "Acme AS",
  verifiedFrom: "noreply@customer.example",
  verifiedReplyTo: "partners@customer.example",
});
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.equal(ok.send, false);
  assert.equal(ok.locale, "no");
  assert.match(ok.subject, /Acme AS/);
  assert.equal(ok.from, "noreply@customer.example");
}

const spanish = previewTenantSellerEmail({
  templateKey: "message_received",
  locale: "es",
  companyDisplayName: "Acme AS",
  verifiedFrom: "noreply@customer.example",
  verifiedReplyTo: "partners@customer.example",
});
assert.equal(spanish.ok, true);
if (spanish.ok) {
  assert.equal(spanish.locale, "es");
  assert.match(spanish.subject, /Nuevo mensaje de Acme AS/);
}

const missingLocale = previewTenantSellerEmail({
  templateKey: "message_received",
  locale: "de",
  companyDisplayName: "Acme AS",
  verifiedFrom: "noreply@customer.example",
  verifiedReplyTo: "partners@customer.example",
});
assert.equal(missingLocale.ok, false);
if (!missingLocale.ok) assert.equal(missingLocale.reason, "missing_locale_copy");
