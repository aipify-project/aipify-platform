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
const customerNumber = "supabase/migrations/candidates/20261129155000_staging_customer_number_format_min_v1.sql";

assert.equal(sha(blocked), "87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc");
assert.equal(sha(repair), "1d61fa49f5c7ff8b296f34382fb4859e430d384d76f5492e64345cb68932a866");
assert.equal(sha(foundation), "f0f802f2354603cfb319f5b055b07c8bf754d937c909de5cbbc6a29681331624");
assert.equal(sha(customerNumber), "fd98ec841b2b55bace034fdd00817834f2e866ee143522bd9ecde45d523f0d7c");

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

const route = readFileSync(join(root, "app/api/app/sales-partner/branding/route.ts"), "utf8");
const patch = route.split("export async function PATCH")[1] ?? "";
const flagAt = patch.indexOf("isSalesPartnerBrandingWritesActivated");
const rpcAt = patch.indexOf('supabase.rpc("upsert_sales_partner_program_branding"');
assert.ok(flagAt >= 0 && rpcAt > flagAt);

const constants = readFileSync(join(root, "lib/sales-partner-commercial-product/constants.ts"), "utf8");
assert.match(constants, /SALES_PARTNER_BRANDING_WRITES_ACTIVATED: boolean = false/);
