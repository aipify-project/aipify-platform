import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const candidate = join(
  process.cwd(),
  "supabase/migrations/candidates/20261218150000_public_seller_registration_existing_customer_reuse_v1.sql",
);
const sql = readFileSync(candidate, "utf8");
const executable = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

assert.match(sql, /complete_growth_partner_public_signup/);
assert.match(executable, /lower\(c\.email\) = lower\(v_auth_email\)/);
assert.match(executable, /existing_customer_identity/);
assert.match(executable, /seller_application_already_exists/);
assert.match(executable, /existing_account_application_conflict/);
assert.match(executable, /unique_violation/);
assert.match(executable, /\(p_payload->>'phone_number'\)/);
assert.doesNotMatch(
  executable,
  /\|\| ' ' \|\| p_payload->>'phone_number'/,
  "unparenthesized phone concat must not remain",
);
assert.doesNotMatch(sql, /drop index.*customers_email_lower_uidx/i);
assert.doesNotMatch(executable, /delete from public\.customers/i);
assert.match(sql, /grant execute on function public\.complete_growth_partner_public_signup\(jsonb\) to authenticated/);

console.log("public-seller-existing-customer-reuse.contract.test.ts: ok");
