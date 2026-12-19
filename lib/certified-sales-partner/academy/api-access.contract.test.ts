import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const ACADEMY_API_ROUTES = [
  "app/api/certified-sales-partner/academy/courses/route.ts",
  "app/api/certified-sales-partner/academy/start/route.ts",
  "app/api/certified-sales-partner/academy/submit/route.ts",
  "app/api/certified-sales-partner/academy/practice/check/route.ts",
  "app/api/certified-sales-partner/academy/certificate/route.ts",
  "app/api/certified-sales-partner/academy/certificates/route.ts",
  "app/api/certified-sales-partner/academy/exam-lock/route.ts",
] as const;

test("Academy seller APIs require eligible partner access", () => {
  const helper = read("lib/certified-sales-partner/academy/api-access.ts");
  assert.match(helper, /requireCspAcademyApiAccess/);
  assert.match(helper, /isCspPartnerPortalStatusAllowed/);
  assert.match(helper, /loadSellerAuthorizedCompaniesForPanel/);
  assert.match(helper, /suspended/);
  for (const route of ACADEMY_API_ROUTES) {
    const src = read(route);
    assert.match(src, /requireCspAcademyApiAccess/, route);
  }
});

test("public certificate verification stays unauthenticated", () => {
  const src = read("app/api/certified-sales-partner/academy/verify/[certificateId]/route.ts");
  assert.doesNotMatch(src, /requireCspAcademyApiAccess/);
});
