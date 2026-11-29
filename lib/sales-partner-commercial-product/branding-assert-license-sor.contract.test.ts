import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SHA256,
  SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SQL_PATH,
} from "./constants";

const root = process.cwd();
const sqlPath = join(root, SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SQL_PATH);
const sql = readFileSync(sqlPath, "utf8");
const sha = createHash("sha256").update(sql).digest("hex");

assert.equal(sha, SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SHA256);
assert.match(sql, /PREPARED_ONLY/);
assert.match(sql, /YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR/);
assert.match(sql, /_sp_branding_assert_write_actor/);
assert.match(sql, /sales_partner_program_licenses/);
assert.match(sql, /tenant_commercial/);
assert.match(sql, /csp_plane_denied/);
assert.match(sql, /Owner or admin role required/);
const fnBody = sql.split("create or replace function public._sp_branding_assert_write_actor")[1] ?? "";
assert.ok(fnBody.length > 0);
assert.doesNotMatch(fnBody, /is_tenant_module_enabled/);
assert.doesNotMatch(fnBody, /insert into public\.tenant_modules/i);
assert.doesNotMatch(fnBody, /insert into public\.sales_partner_program_licenses/i);
assert.match(fnBody, /sales_partner_program_licenses/);

console.log("sales-partner-commercial-product/branding-assert-license-sor.contract.test.ts: ok");
