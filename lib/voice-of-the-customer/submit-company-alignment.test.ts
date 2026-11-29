import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}
function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}

const VOC_SQL =
  "docs/platform/sql-candidates/submit_voc_feedback_company_id_alignment_v1.sql";
assert.equal(
  sha256(VOC_SQL),
  "7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171",
);
assert.match(read(VOC_SQL), /_app_resolve_customer_tenant_for_auth/);
assert.match(read(VOC_SQL), /v_company_id := \(v_resolve->>'company_id'\)::uuid/);
const sqlBody = read(VOC_SQL).split("create or replace function")[1] ?? "";
assert.doesNotMatch(sqlBody, /_presence_tenant_for_auth\(\)/);

const submitRoute = read("app/api/voice-of-the-customer/submit/route.ts");
assert.match(submitRoute, /persist_unconfirmed|ok: true/);
assert.match(submitRoute, /sanitizePagePath|split\("\?"\)/);
assert.match(submitRoute, /description_required/);
assert.doesNotMatch(submitRoute, /attachment_url/);

const dialog = read("components/app/voice-of-the-customer/ShareFeedbackDialog.tsx");
assert.match(dialog, /payload\?\.ok === true/);
assert.match(dialog, /submitLockRef/);
assert.match(dialog, /labels\.submitError/);
assert.match(dialog, /sanitizePath/);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  assert.match(read(`locales/${loc}/shell.json`), /"submitError"/);
  assert.match(read(`locales/${loc}/shell.json`), /"trustStatementLinkAria"/);
}

// V16 YES pack SHAs still pin (not reapplied)
assert.equal(
  sha256("docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);

console.log("submit-company-alignment.test.ts: ok");
