import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("academy studio actions resolve company org server-side and support unpublish", () => {
  const src = read("app/api/academy-studio/actions/route.ts");
  assert.match(src, /resolveCallerCompanyOrganizationId/);
  assert.match(src, /issuer_organization_mismatch/);
  assert.match(src, /unpublishSellerCatalogCourse/);
  assert.match(src, /company_sellers/);
  assert.match(src, /aipify_sellers/);
});

test("company org resolver never invents Aipify branding", () => {
  const src = read("lib/certified-sales-partner/academy/studio-company-org.ts");
  assert.match(src, /organization_users/);
  assert.match(src, /server-only/);
  assert.doesNotMatch(src, /Aipify Group AS/);
});
