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
  "app/api/certified-sales-partner/academy/exam-lock/route.ts",
] as const;

const ACADEMY_CERTIFICATE_ROUTES = [
  "app/api/certified-sales-partner/academy/certificate/route.ts",
  "app/api/certified-sales-partner/academy/certificates/route.ts",
] as const;

test("Academy seller APIs require eligible partner access", () => {
  const helper = read("lib/certified-sales-partner/academy/api-access.ts");
  const learner = read("lib/certified-sales-partner/academy/learner-access.ts");
  assert.match(helper, /requireCspAcademyApiAccess/);
  assert.match(helper, /isCspPartnerPortalStatusAllowed/);
  assert.match(helper, /resolveAcademyLearnerAccess/);
  assert.match(learner, /loadSellerAuthorizedCompaniesForPanel/);
  assert.match(learner, /"approved"/);
  assert.match(learner, /"in_academy"/);
  assert.doesNotMatch(learner, /"certification_required"/);
  assert.match(learner, /suspended/);
  assert.match(helper, /requireCspAcademyCertificateAccess/);
  assert.match(helper, /membershipOnly/);
  assert.match(read("app/app/academy/page.tsx"), /membershipOnly/);
  assert.match(
    read("app/app/sales-partner/template.tsx"),
    /learner.membershipOnly/,
  );
  for (const route of ACADEMY_API_ROUTES) {
    const src = read(route);
    assert.match(src, /requireCspAcademyApiAccess/, route);
  }
  for (const route of ACADEMY_CERTIFICATE_ROUTES) {
    const src = read(route);
    assert.match(src, /requireCspAcademyCertificateAccess/, route);
  }
});

test("Academy page and sales-partner layout keep pending applicants on application status", () => {
  const page = read("app/app/sales-partner/academy/page.tsx");
  const layout = read("app/app/sales-partner/layout.tsx");
  const panel = read("components/app/sales-partner-commercial/SellerApplicationStatusPanel.tsx");
  assert.match(page, /resolveAcademyLearnerAccess/);
  assert.match(layout, /resolveAcademyLearnerAccess/);
  assert.match(layout, /\/app\/sales-partner\/academy/);
  assert.match(layout, /redirect\("\/app\/sales-partner\/academy"\)/);
  assert.match(layout, /isSellerAcademyLearnerPath/);
  assert.match(layout, /CspPortalSessionProvider/);
  assert.match(layout, /CspSalesPartnerAppShell/);
  assert.match(layout, /membershipOnly/);
  assert.match(layout, /SellerApplicationStatusPanel/);
  assert.match(page, /membershipOnly/);
  assert.match(page, /redirect\("\/app\/sales-partner"\)/);
  assert.match(read("app/app/sales-partner/certificates/page.tsx"), /membershipOnly/);
  assert.match(read("app/app/sales-partner/certificates/page.tsx"), /listCallerAcademyCertificates/);
  assert.match(read("app/api/presence/notifications/inbox/route.ts"), /filterAcademyPublicationNotifications/);
  assert.match(read("components/app/presence/DesktopPresenceFoundationPanel.tsx"), /\/api\/presence\/notifications/);
  assert.doesNotMatch(
    read("components/app/presence/DesktopPresenceFoundationPanel.tsx"),
    /list_presence_notifications/,
  );
  assert.match(panel, /approved \?/);
  assert.doesNotMatch(layout, /isCspPublicSellingStatus/);
  assert.match(
    read("app/api/certified-sales-partner/academy/certificate/route.ts"),
    /requireCspAcademyCertificateAccess/,
  );
  assert.match(
    read("app/api/certified-sales-partner/academy/certificates/route.ts"),
    /requireCspAcademyCertificateAccess/,
  );
});

test("public certificate verification stays unauthenticated", () => {
  const src = read("app/api/certified-sales-partner/academy/verify/[certificateId]/route.ts");
  assert.doesNotMatch(src, /requireCspAcademyApiAccess/);
});
