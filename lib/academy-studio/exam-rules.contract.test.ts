import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("Studio create and edit send configurable exam rules including zero pass mark", () => {
  const panel = read("components/academy-studio/AcademyStudioPanel.tsx");
  assert.match(panel, /exam_question_count: rules\.rules\.questionCount/);
  assert.match(panel, /passing_threshold: rules\.rules\.passMark/);
  assert.match(panel, /validateAcademyExamRules/);
  assert.doesNotMatch(panel, /Math\.max\(1, Math\.min\(100, Number\(createPassMark\)/);
  assert.doesNotMatch(panel, /surface === "platform" \|\| surface === "super" \? "80" : "75"/);
});

test("Studio actions validate exam rules and persist through the canonical setter", () => {
  const route = read("app/api/academy-studio/actions/route.ts");
  assert.match(route, /validateAcademyExamRules/);
  assert.match(route, /set_academy_studio_exam_rules/);
  assert.match(route, /exam_rules_storage_pending/);
  assert.match(route, /bank_too_small/);
});

test("Studio create and edit persist the selected product through Core", () => {
  const panel = read("components/academy-studio/AcademyStudioPanel.tsx");
  const workspace = read("components/academy-studio/AcademyStudioCourseWorkspace.tsx");
  const overview = read("components/academy-studio/AcademyStudioCourseOverview.tsx");
  const route = read("app/api/academy-studio/actions/route.ts");
  const parse = read("lib/academy-studio/parse.ts");
  assert.match(panel, /product_id: selected.productId, product_key: selected.academyKey/);
  assert.match(workspace, /product_key: selectedProductId/);
  assert.match(overview, /course\.product_key/);
  assert.match(route, /set_academy_studio_course_product/);
  assert.match(route, /product_storage_pending/);
  assert.match(parse, /csp_product_key/);
});

test("exam scoring treats zero percent as valid only after a completed test", () => {
  const quiz = read("lib/certified-sales-partner/academy-quiz.ts");
  assert.match(quiz, /answeredCount >= total/);
  assert.match(quiz, /requiredCorrect/);
});

test("protected exam-rules SQL candidate allows zero and does not auto-change live banks", () => {
  const sql = read("supabase/candidates/20261221050000_academy_configurable_exam_rules_v1.sql");
  assert.match(sql, /passing_threshold between 0 and 100/);
  assert.match(sql, /pass_score between 0 and 100/);
  assert.match(sql, /set_academy_studio_exam_rules/);
  assert.match(sql, /set_academy_studio_course_product/);
  assert.match(sql, /_academy_exam_required_correct/);
  assert.match(sql, /Does NOT auto-change live Kompis Web 15-of-25/);
  assert.doesNotMatch(sql, /greatest\(1, least\(100, coalesce\(v_studio\.passing_threshold, 80\)\)\)/);
  const verify = read("supabase/candidates/20261221050000_academy_configurable_exam_rules_v1_verify.sql");
  assert.match(verify, /product_setter_rpc/);
  assert.match(verify, /studio_row_returns_product_key/);
});
