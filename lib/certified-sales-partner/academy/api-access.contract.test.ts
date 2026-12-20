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
  const learner = read("lib/certified-sales-partner/academy/learner-access.ts");
  assert.match(helper, /requireCspAcademyApiAccess/);
  assert.match(helper, /isCspPartnerPortalStatusAllowed/);
  assert.match(helper, /resolveAcademyLearnerAccess/);
  assert.match(learner, /loadSellerAuthorizedCompaniesForPanel/);
  assert.match(learner, /certification_required/);
  assert.match(learner, /suspended/);
  for (const route of ACADEMY_API_ROUTES) {
    const src = read(route);
    assert.match(src, /requireCspAcademyApiAccess/, route);
  }
});

test("Academy page and sales-partner layout allow pending learner access without sales rights", () => {
  const page = read("app/app/sales-partner/academy/page.tsx");
  const layout = read("app/app/sales-partner/layout.tsx");
  assert.match(page, /resolveAcademyLearnerAccess/);
  assert.match(layout, /resolveAcademyLearnerAccess/);
  assert.match(layout, /\/app\/sales-partner\/academy/);
  assert.match(layout, /redirect\("\/app\/sales-partner\/academy"\)/);
  assert.match(layout, /isSellerAcademyLearnerPath/);
  assert.match(layout, /CspPortalSessionProvider/);
  assert.match(layout, /CspSalesPartnerAppShell/);
  assert.match(layout, /membershipOnly/);
  assert.match(page, /membershipOnly/);
  assert.match(read("app/app/sales-partner/certificates/page.tsx"), /membershipOnly/);
  assert.doesNotMatch(layout, /isCspPublicSellingStatus/);
});

test("public certificate verification stays unauthenticated", () => {
  const src = read("app/api/certified-sales-partner/academy/verify/[certificateId]/route.ts");
  assert.doesNotMatch(src, /requireCspAcademyApiAccess/);
});
