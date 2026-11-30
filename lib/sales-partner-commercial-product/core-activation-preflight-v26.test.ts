import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

function sha256(rel: string): string {
  const abs = join(process.cwd(), rel);
  assert.equal(existsSync(abs), true, `missing ${rel}`);
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

const ITEM1 =
  "supabase/migrations/candidates/20261130150000_sales_partner_merchant_operational_core_v1.sql";
const ITEM2 =
  "supabase/migrations/candidates/20261130133000_sales_partner_branding_assert_dual_membership_fix_v1.sql";

assert.equal(
  sha256(ITEM1),
  "430b942f6b85b68cd8253987e7ca293bd98af79761a2b8d50733bcf0008d05ba",
);
assert.equal(
  sha256(ITEM2),
  "1f2681f49dcbb5456947a49aa23d73267a61d4686c5b5c45c52cebd1459375d1",
);

const item1 = readFileSync(join(process.cwd(), ITEM1), "utf8");
assert.match(item1, /create table if not exists public\.sales_partner_recruitment_landings/);
assert.match(item1, /revoke all on table public\.sales_partner_merchant_settlements/);
assert.doesNotMatch(item1, /create or replace function/);

const item2 = readFileSync(join(process.cwd(), ITEM2), "utf8");
assert.match(item2, /_sp_branding_assert_write_actor/);
assert.match(item2, /v_has_commercial/);
assert.match(item2, /csp_plane_denied/);

const greenfield =
  "supabase/migrations/candidates/20261130160000_sales_partner_merchant_operational_core_greenfield_v1.sql";
const green = readFileSync(join(process.cwd(), greenfield), "utf8");
assert.match(green, /merchant_operational_tables_already_exist/);
assert.doesNotMatch(green, /create table if not exists/);

const capacity =
  "supabase/migrations/candidates/20261130162000_sales_partner_capacity_count_sellers_only_v1.sql";
assert.match(readFileSync(join(process.cwd(), capacity), "utf8"), /role = 'seller'/);

const rpcs =
  "supabase/migrations/candidates/20261130163000_sales_partner_merchant_operational_rpcs_v1.sql";
const rpcBody = readFileSync(join(process.cwd(), rpcs), "utf8");
assert.match(rpcBody, /upsert_sales_partner_recruitment_landing/);
assert.match(rpcBody, /submit_sales_partner_seller_application/);
assert.match(rpcBody, /create_sales_partner_merchant_sales_link/);
assert.match(rpcBody, /upsert_sales_partner_merchant_commission_rule/);
assert.match(rpcBody, /ingest_sales_partner_merchant_conversion/);
assert.match(rpcBody, /provider_not_activated/);
assert.match(rpcBody, /local_fixture/);
assert.match(rpcBody, /upsert_sales_partner_merchant_material/);
assert.match(rpcBody, /upsert_sales_partner_merchant_learning_item/);

console.log("core-activation-preflight-v26.test.ts: ok");
