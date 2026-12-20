import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

const forward = read("supabase/candidates/20261220210000_csp_academy_approval_gate_v1.sql");
const verify = read("supabase/candidates/20261220210000_csp_academy_approval_gate_v1_verify.sql");
const authz = read("supabase/candidates/20261220210000_csp_academy_approval_gate_v1_staging_authz_plan.sql");

assert.match(forward, /'approved', 'active', 'certified', 'in_academy'/);
assert.doesNotMatch(forward, /'applied', 'pending', 'certification_required'/);
assert.match(verify, /training_requires_approval/);
assert.match(authz, /pending_status_not_training/);
assert.match(authz, /approved_status_can_train/);
assert.match(authz, /jwt_pending_catalog_denied/);
assert.match(authz, /approved_seller_catalog_available/);
assert.match(authz, /pending_keeps_company_training/);
assert.match(authz, /join public\.users u on u\.id = p\.auth_user_id/);
assert.match(authz, /'applied', 'registered', 'under_review', 'needs_information'/);
assert.doesNotMatch(authz, /set status = 'certification_required'/);
