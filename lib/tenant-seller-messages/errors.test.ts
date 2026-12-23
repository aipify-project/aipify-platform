import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isTechnicalTenantSellerErrorLeak,
  tenantSellerMessageErrorKey,
} from "./errors";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "../i18n/customer-active-locale-registry";

assert.equal(
  tenantSellerMessageErrorKey("core_not_applied"),
  "tenantSellerMessages.errors.unavailable",
);
assert.equal(
  tenantSellerMessageErrorKey("unauthorized"),
  "tenantSellerMessages.errors.unauthorized",
);
assert.equal(
  tenantSellerMessageErrorKey("csp_plane_forbidden"),
  "tenantSellerMessages.errors.forbidden",
);
assert.equal(isTechnicalTenantSellerErrorLeak("tcm_send_program_message"), true);
assert.equal(isTechnicalTenantSellerErrorLeak("Message could not be sent."), false);

for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
  const json = JSON.parse(
    readFileSync(join("locales", locale, "customer-app", "core.json"), "utf8"),
  ) as {
    tenantSellerMessages?: {
      errors?: Record<string, string>;
      actions?: Record<string, string>;
      panel?: Record<string, string>;
    };
  };
  assert.ok(json.tenantSellerMessages?.errors?.unavailable, `${locale} unavailable`);
  assert.ok(json.tenantSellerMessages?.errors?.unauthorized, `${locale} unauthorized`);
  assert.ok(json.tenantSellerMessages?.errors?.forbidden, `${locale} forbidden`);
  assert.ok(json.tenantSellerMessages?.actions?.restore, `${locale} restore`);
  assert.ok(json.tenantSellerMessages?.panel?.sellerEmptyBody, `${locale} sellerEmptyBody`);
  assert.doesNotMatch(
    json.tenantSellerMessages!.panel!.sellerEmptyBody,
    /authorised seller|autorisert selger|Certified Sales Partner|sertifisert selger/i,
    `${locale} seller empty copy`,
  );
  assert.equal(
    isTechnicalTenantSellerErrorLeak(json.tenantSellerMessages!.errors!.unavailable),
    false,
    `${locale} leak`,
  );
}

console.log("tenant-seller-messages/errors.test.ts: ok");
