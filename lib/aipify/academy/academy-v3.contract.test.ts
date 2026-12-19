import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("V3 SQL creates real Phase 94 schema and does not dummy academy_settings", () => {
  const sql = read("supabase/candidates/20261219180000_academy_staging_core_parity_functional_closure_v3.sql");
  assert.match(sql, /create table if not exists public\.academy_settings/);
  assert.match(sql, /v_settings public\.academy_settings/);
  assert.doesNotMatch(sql, /create type public\.academy_settings/);
  assert.match(sql, /academy_v3_unexpected_phase94_drift/);
  assert.match(sql, /academy_v3_seed_on_read_still_present/);
  assert.match(sql, /list_academy_learner_studio_courses/);
  assert.doesNotMatch(sql, /partner_id uuid/);
  assert.doesNotMatch(sql, /csp_list_eligible_academy_courses/);
});

test("V3 rollback restores seed-on-read and leaves additive parity tables", () => {
  const sql = read("supabase/candidates/20261219180000_academy_staging_core_parity_functional_closure_v3_rollback.sql");
  assert.match(sql, /perform public\._aac_seed_paths/);
  assert.match(sql, /Growth Partner Onboarding/);
  assert.doesNotMatch(sql, /drop table if exists public\.academy_settings/);
});
