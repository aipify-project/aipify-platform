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

test("V4 exam integrity pack binds session, issued set, and relation-scoped identity", () => {
  const sql = read("supabase/candidates/20261219230000_academy_seller_learner_identity_exam_integrity_v2.sql");
  assert.match(sql, /least\(100, v_participation \+ 20\)/);
  assert.match(sql, /_csp_academy_training_identity/);
  assert.match(sql, /aipify_training/);
  assert.match(sql, /company_training/);
  assert.match(sql, /issued_positions/);
  assert.match(sql, /exam_session_required/);
  assert.match(sql, /issued_question_set_mismatch/);
  assert.match(sql, /csp_get_academy_exam_session_questions/);
  assert.match(sql, /'resumed', true/);
  assert.match(sql, /certification_required/);
  assert.match(sql, /academy_v4_requires_v3_seed_stop/);
  assert.doesNotMatch(sql, /perform public\._aac_seed_paths/);
  assert.match(sql, /q.answer_key/);
  assert.match(sql, /p_answers ->>/);
  assert.doesNotMatch(sql, /'answer_key'/);
  assert.match(sql, /kompis_web_v1/);
  assert.match(sql, /sales_partner_v1/);
});

test("V4 rollback is Staging-only and restores failing V3 readiness", () => {
  const sql = read("supabase/candidates/20261219230000_academy_seller_learner_identity_exam_integrity_v2_rollback.sql");
  assert.match(sql, /Do not use this rollback on Production/);
  assert.match(sql, /'readiness_score', null/);
  assert.match(sql, /partner_not_found/);
});

test("dual-gate pack syncs Aipify certification without opening sales on approval alone", () => {
  const sql = read("supabase/candidates/20261220010000_academy_approval_certification_dual_gate_v1.sql");
  assert.match(sql, /csp_sync_academy_learner_certification/);
  assert.match(sql, /_csp_academy_bind_learner_certifications/);
  assert.match(sql, /certification_status = 'passed'/);
  assert.match(sql, /issuer_kind = 'platform'/);
  assert.match(sql, /exam_session_required/);
  assert.doesNotMatch(sql, /partner_status = 'approved'/);
  assert.doesNotMatch(sql, /insert into public.csp_partner_profiles/);
  const rollback = read("supabase/candidates/20261220010000_academy_approval_certification_dual_gate_v1_rollback.sql");
  assert.match(rollback, /Do not use this rollback on Production/);
  assert.doesNotMatch(rollback, /growth_partner_app_profiles/);
});

test("Production combined pack stops seed-on-read and keeps numeric readiness", () => {
  const sql = read("supabase/candidates/20261220020000_academy_production_combined_parity_dual_gate_v1.sql");
  assert.match(sql, /least\(100, v_participation \+ 20\)/);
  assert.match(sql, /_csp_academy_training_identity/);
  assert.match(sql, /exam_session_required/);
  assert.match(sql, /csp_sync_academy_learner_certification/);
  assert.match(sql, /academy_v4_prod_combined_already_present/);
  assert.doesNotMatch(sql, /perform public\._aac_seed_paths/);
  assert.doesNotMatch(sql, /'readiness_score', null/);
  const rollback = read("supabase/candidates/20261220020000_academy_production_combined_parity_dual_gate_v1_rollback.sql");
  assert.match(rollback, /least\(100, v_participation \+ 20\)/);
  assert.match(rollback, /perform public\._aac_seed_paths/);
  assert.doesNotMatch(rollback, /'readiness_score', null/);
});

test("ordinary start and submit bind certification to the issued Core question set", () => {
  const start = read("app/api/certified-sales-partner/academy/start/route.ts");
  const submit = read("app/api/certified-sales-partner/academy/submit/route.ts");
  assert.match(start, /lock.issuedPositions/);
  assert.match(start, /corePositionToLocalQuestionIdForProduct/);
  assert.match(submit, /examQuestionIds/);
  assert.match(submit, /getCoreExamSessionForAuth/);
  assert.doesNotMatch(start, /partner_not_found/);
  assert.doesNotMatch(submit, /partner_not_found/);
  const lock = read("lib/certified-sales-partner/academy/exam-kompis-lock-server.ts");
  assert.match(lock, /existing.issuedPositions.length > 0/);
  const practice = read("app/api/certified-sales-partner/academy/practice/check/route.ts");
  assert.match(practice, /practice_not_allowed/);
  assert.match(practice, /trainingStatus/);
});
