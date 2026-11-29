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
assert.match(submitRoute, /parseVocSubmitBody/);
assert.match(submitRoute, /mapVocSubmitError/);
assert.match(submitRoute, /idempotency_key/);
assert.match(submitRoute, /result\.ok !== true \|\| !result\.id/);
assert.doesNotMatch(submitRoute, /attachment_url/);

const contract = read("lib/voice-of-the-customer/submit-contract.ts");
assert.match(contract, /sanitizeFeedbackPageUrl/);
assert.match(contract, /split\("\?"\)/);
assert.match(contract, /empty_description/);
assert.match(contract, /SECRETISH/);

const dialog = read("components/app/voice-of-the-customer/ShareFeedbackDialog.tsx");
assert.match(dialog, /payload\?\.ok === true/);
assert.match(dialog, /payload\.id/);
assert.match(dialog, /submitLockRef/);
assert.match(dialog, /labels\.submitError/);
assert.match(dialog, /sanitizePath|errorDetail|idempotency_key/);
assert.match(dialog, /setErrorDetail/);
assert.match(dialog, /admin_reply_text/);
assert.match(dialog, /historyReplyLabel/);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  assert.match(read(`locales/${loc}/shell.json`), /"submitError"/);
  assert.match(read(`locales/${loc}/shell.json`), /"trustStatementLinkAria"/);
  assert.match(read(`locales/${loc}/shell.json`), /"historyReplyLabel"/);
}

// V16 YES pack SHAs still pin (not reapplied)
assert.equal(
  sha256("docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);

assert.equal(
  sha256("docs/platform/sql-candidates/voc_feedback_admin_reply_text_v1.sql"),
  "3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2",
);

console.log("submit-company-alignment.test.ts: ok");
