import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isTechnicalTenantSellerErrorLeak,
  tenantSellerMessageErrorKey,
} from "./errors";

assert.equal(
  tenantSellerMessageErrorKey("core_not_applied"),
  "tenantSellerMessages.errors.unavailable",
);
assert.equal(
  tenantSellerMessageErrorKey("csp_plane_forbidden"),
  "tenantSellerMessages.errors.forbidden",
);
assert.equal(isTechnicalTenantSellerErrorLeak("tcm_send_program_message"), true);
assert.equal(isTechnicalTenantSellerErrorLeak("Message could not be sent."), false);

const locales = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
for (const locale of locales) {
  const json = JSON.parse(
    readFileSync(join("locales", locale, "customer-app", "core.json"), "utf8"),
  ) as {
    tenantSellerMessages?: {
      errors?: Record<string, string>;
      actions?: Record<string, string>;
    };
  };
  assert.ok(json.tenantSellerMessages?.errors?.unavailable, `${locale} unavailable`);
  assert.ok(json.tenantSellerMessages?.errors?.forbidden, `${locale} forbidden`);
  assert.ok(json.tenantSellerMessages?.actions?.restore, `${locale} restore`);
  assert.equal(
    isTechnicalTenantSellerErrorLeak(json.tenantSellerMessages!.errors!.unavailable),
    false,
    `${locale} leak`,
  );
}

console.log("tenant-seller-messages/errors.test.ts: ok");
