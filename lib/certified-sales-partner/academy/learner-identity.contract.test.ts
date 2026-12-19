import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("V3 follow-up SQL restores numeric readiness and learner identity without a new Academy engine", () => {
  const sql = read("supabase/candidates/20261219210000_academy_v3_dashboard_readiness_and_learner_identity_v1.sql");
  assert.match(sql, /least\(100, v_participation \+ 20\)/);
  assert.match(sql, /_csp_academy_training_identity/);
  assert.match(sql, /certification_required/);
  assert.match(sql, /list_seller_authorized_companies/);
  assert.match(sql, /learner_auth_user_id/);
  assert.match(sql, /academy_v3_followup_seed_on_read_returned/);
  assert.doesNotMatch(sql, /perform public\._aac_seed_paths/);
  assert.doesNotMatch(sql, /create table if not exists public\.academy_studio/);
  assert.match(sql, /kompis_bedrift_v1/);
  assert.match(sql, /sales_partner_v1/);
});

test("V3 follow-up rollback restores partner_not_found catalog gate", () => {
  const sql = read("supabase/candidates/20261219210000_academy_v3_dashboard_readiness_and_learner_identity_v1_rollback.sql");
  assert.match(sql, /partner_not_found/);
  assert.match(sql, /'readiness_score', null/);
});
