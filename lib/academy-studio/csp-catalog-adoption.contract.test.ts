import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const forward = readFileSync(
  join(root, "supabase/candidates/20261221120000_academy_studio_csp_catalog_adoption_v1.sql"),
  "utf8",
);
const forwardFix = readFileSync(
  join(root, "supabase/candidates/20261221140000_academy_studio_csp_catalog_adoption_v1_1.sql"),
  "utf8",
);
const payload = readFileSync(
  join(root, "supabase/candidates/20261221120000_academy_studio_csp_catalog_adoption_payload.json"),
  "utf8",
);
const catalog = readFileSync(
  join(root, "lib/certified-sales-partner/academy/eligible-academy-catalog.ts"),
  "utf8",
);

test("seller catalog no longer invents an operational fallback catalog", () => {
  assert.doesNotMatch(catalog, /builtinFallbackCourses/);
  assert.match(catalog, /catalog_unavailable/);
});

test("adoption SQL preserves Core banks, attempts, and certificates", () => {
  assert.match(forward, /kompis_web_v1/);
  assert.match(forward, /kompis_bedrift_v1/);
  assert.match(forward, /sales_partner_v1/);
  assert.doesNotMatch(forward, /delete from public\.csp_academy_questions/);
  assert.doesNotMatch(forward, /delete from public\.csp_academy_attempts/);
  assert.doesNotMatch(forward, /delete from public\.csp_product_certifications/);
  assert.match(forward, /set_academy_studio_exam_rules/);
  assert.match(forward, /upsert_academy_studio_question/);
  assert.match(forward, /correct_answer/);
  assert.match(forward, /issued_question_locked/);
  assert.doesNotMatch(payload, /answer_key/);
  assert.doesNotMatch(payload, /correct_answer/);
});

test("adoption V1.1 stores NULL Studio exam count when Core stored count is 0", () => {
  assert.match(forwardFix, /nullif\(coalesce\(v_csp\.exam_question_count, 0\), 0\)/);
  assert.doesNotMatch(forwardFix, /exam_question_count = coalesce\(v_csp\.exam_question_count, 0\)/);
  assert.doesNotMatch(forwardFix, /delete from public\.csp_academy_questions/);
});
