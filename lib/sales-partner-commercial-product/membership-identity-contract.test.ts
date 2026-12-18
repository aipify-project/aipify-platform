import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const sqlRel =
  "supabase/migrations/candidates/20261218180000_sales_partner_membership_identity_contract_v1.sql";
const rollbackRel =
  "supabase/migrations/candidates/20261218180000_sales_partner_membership_identity_contract_v1.rollback.sql";
const verifyRel =
  "supabase/migrations/candidates/20261218180000_sales_partner_membership_identity_contract_v1.verify.sql";

assert.equal(existsSync(join(root, sqlRel)), true);
assert.equal(existsSync(join(root, rollbackRel)), true);
assert.equal(existsSync(join(root, verifyRel)), true);

const sql = readFileSync(join(root, sqlRel), "utf8");
const rollback = readFileSync(join(root, rollbackRel), "utf8");

assert.match(sql, /CANDIDATE ONLY/);
assert.match(sql, /_sp_canonical_auth_user_id/);
assert.match(sql, /seller_auth_user_required/);
assert.match(sql, /sales_partner_program_memberships_identity_guard/);
assert.match(sql, /Does NOT rewrite organization\/customer IDs into Auth IDs/);
assert.match(sql, /activate_sales_partner_seller_seat/);
assert.match(sql, /list_seller_authorized_companies/);
assert.match(sql, /decide_sales_partner_seller_application/);
assert.match(sql, /activate_sales_partner_commercial_license_from_payment/);
assert.match(sql, /Remaps only public\.users\.id/);
assert.doesNotMatch(sql, /set seller_user_id = p\.owner_tenant_id/);
assert.doesNotMatch(sql, /set seller_user_id = .*organizations/);
assert.match(rollback, /Does NOT rewrite membership rows/);
assert.match(rollback, /m\.seller_user_id = v_uid/);

const webhook = readFileSync(join(root, "lib/app-commerce/stripe-sp-license-webhook.ts"), "utf8");
assert.match(webhook, /aipify_auth_user_id/);
assert.doesNotMatch(
  webhook,
  /metaString\(meta, \["aipify_customer_id", "customer_id"\]\)/,
);

const checkout = readFileSync(join(root, "lib/app-commerce/create-commerce-checkout.ts"), "utf8");
assert.match(checkout, /aipify_auth_user_id/);

const decide = readFileSync(
  join(root, "app/api/app/sales-partner/sellers/applications/decide/route.ts"),
  "utf8",
);
assert.match(decide, /membership\?\.status/);
assert.doesNotMatch(decide, /p_seller_user_id: sellerUserId/);

const digest = createHash("sha256").update(sql).digest("hex");
assert.equal(digest.length, 64);

console.log("membership-identity-contract.test.ts: ok", { sha256: digest });
