import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const candidate = join(
  process.cwd(),
  "supabase/migrations/candidates/20261218010000_public_seller_registration_phone_json_op_hotfix_v1.sql",
);
const sql = readFileSync(candidate, "utf8");
const executable = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

assert.match(sql, /complete_growth_partner_public_signup/);
assert.match(executable, /\(p_payload->>'phone_number'\)/);
assert.doesNotMatch(
  executable,
  /\|\| ' ' \|\| p_payload->>'phone_number'/,
  "unparenthesized phone concat must not remain in executable SQL",
);
assert.match(sql, /grant execute on function public\.complete_growth_partner_public_signup\(jsonb\) to authenticated/);

console.log("public-seller-registration-hotfix.contract.test.ts: ok");
