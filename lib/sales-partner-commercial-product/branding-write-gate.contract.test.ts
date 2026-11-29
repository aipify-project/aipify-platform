import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function sha(relativePath: string): string {
  return createHash("sha256").update(readFileSync(join(root, relativePath))).digest("hex");
}

const blocked = "docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql";
const repair = "supabase/migrations/candidates/20261129153000_sales_partner_branding_write_gate_staging_repair_v1.sql";
const foundation = "docs/platform/sql-candidates/sales_partner_program_branding_v2_production_foundation.sql";
const gateOn = "docs/platform/sql-candidates/sales_partner_branding_production_db_gate_on_v1.sql";
const customerNumber = "supabase/migrations/candidates/20261129155000_staging_customer_number_format_min_v1.sql";
const customersIdentity = "supabase/migrations/candidates/20261129156000_staging_customers_identity_columns_min_v1.sql";
const tenantModules = "supabase/migrations/candidates/20261129157000_staging_tenant_modules_license_helpers_min_v1.sql";
const brandingVerify = "supabase/migrations/candidates/20261129158000_sales_partner_branding_rpc_security_verify_v1.sql";

assert.equal(sha(blocked), "87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc");
assert.equal(sha(repair), "1d61fa49f5c7ff8b296f34382fb4859e430d384d76f5492e64345cb68932a866");
assert.equal(sha(foundation), "f0f802f2354603cfb319f5b055b07c8bf754d937c909de5cbbc6a29681331624");
assert.equal(sha(gateOn), "a4033854d6ceb99640ae9f56f65437b20f8e58b2d174a4adb40e879336c3cfd8");
assert.equal(sha(customerNumber), "fd98ec841b2b55bace034fdd00817834f2e866ee143522bd9ecde45d523f0d7c");
assert.equal(sha(customersIdentity), "e91daef849378ac5014a786ab547f4d1f11b0e0aac8340b8426d20c08ec2c973");
assert.equal(sha(tenantModules), "8012f3bd1ad7b472e008347f681ebb0dcd13dcc5e928a6adbf142d1245d02603");
assert.equal(sha(brandingVerify), "7c2168bae14b0ef96d826d4bffa56f2a9c7f1f6f38b24cb96f7913ff04e7df3a");

const gateOnSql = readFileSync(join(root, gateOn), "utf8");
assert.match(gateOnSql, /writes_enabled = true/);
assert.match(gateOnSql, /YES_AGENT4_V17_PRODUCTION_BRANDING_DB_GATE_ON/);
assert.match(gateOnSql, /Does NOT flip SALES_PARTNER_BRANDING_WRITES_ACTIVATED/);
assert.doesNotMatch(gateOnSql, /SALES_PARTNER_BRANDING_WRITES_ACTIVATED\s*=/);
assert.doesNotMatch(gateOnSql, /drop table/i);

const customersSql = readFileSync(join(root, customersIdentity), "utf8");
assert.match(customersSql, /add column if not exists customer_number/);
assert.doesNotMatch(customersSql, /drop table/i);
assert.doesNotMatch(customersSql, /setval\(/);

const modulesSql = readFileSync(join(root, tenantModules), "utf8");
assert.match(modulesSql, /create table if not exists public\.tenant_modules/);
assert.match(modulesSql, /is_tenant_module_enabled/);
assert.doesNotMatch(modulesSql, /sales_partner_commercial['"]\s*,/);
assert.doesNotMatch(modulesSql, /insert into public\.tenant_modules/i);

for (const path of [repair, foundation]) {
  const sql = readFileSync(join(root, path), "utf8");
  assert.match(sql, /writes_enabled boolean not null default false/);
  assert.match(sql, /branding_writer_not_activated/);
  assert.match(sql, /csp_plane_denied/);
  assert.match(sql, /tenant_commercial license inactive/);
  assert.match(sql, /allow_remove_vendor_attribution = false/);
  assert.doesNotMatch(sql, /set_sales_partner_branding_write_gate/);
  assert.doesNotMatch(sql, /grant execute on function public\._sp_branding_assert_write_actor/);
  assert.doesNotMatch(sql, /current_setting\(/);
  const upsert = sql.split("create or replace function public.upsert_sales_partner_program_branding")[1] ?? "";
  assert.equal(upsert.includes("_sp_branding_require_admin(v_org)"), false);
  assert.match(upsert, /_sp_branding_assert_write_actor\(v_org\)/);
}

const repairSql = readFileSync(join(root, repair), "utf8");
assert.match(repairSql, /branding table missing/);
assert.doesNotMatch(repairSql, /create table if not exists public\.sales_partner_program_branding/);

const numberSql = readFileSync(join(root, customerNumber), "utf8");
assert.match(numberSql, /create sequence if not exists public\.customer_number_seq/);
assert.match(numberSql, /format_customer_number/);
assert.doesNotMatch(numberSql, /setval\(/);
assert.doesNotMatch(numberSql, /drop /i);

const verifySql = readFileSync(join(root, brandingVerify), "utf8");
assert.match(verifySql, /is_tenant_module_enabled_missing_apply_tenant_modules_first/);
assert.match(verifySql, /branding_writer_not_activated/);
assert.doesNotMatch(verifySql, /create or replace function public\.upsert_sales_partner_program_branding/);
assert.doesNotMatch(verifySql, /writes_enabled\s*=\s*true/);

const route = readFileSync(join(root, "app/api/app/sales-partner/branding/route.ts"), "utf8");
const patch = route.split("export async function PATCH")[1] ?? "";
const flagAt = patch.indexOf("isSalesPartnerBrandingWritesActivated");
const rpcAt = patch.indexOf('supabase.rpc("upsert_sales_partner_program_branding"');
assert.ok(flagAt >= 0 && rpcAt > flagAt);

const constants = readFileSync(join(root, "lib/sales-partner-commercial-product/constants.ts"), "utf8");
assert.match(constants, /SALES_PARTNER_BRANDING_WRITES_ACTIVATED: boolean = true/);
assert.match(
  constants,
  /YES_AGENT4_V17_PRODUCTION_BRANDING_APP_WRITER/,
);
