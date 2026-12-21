import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("lessons and exam panels use InteractiveLearningShell", () => {
  const lessons = read("components/partners-portal/CertifiedSalesPartnerLessonsPanel.tsx");
  const exam = read("components/partners-portal/CertifiedSalesPartnerExamPanel.tsx");
  assert.match(lessons, /InteractiveLearningShell/);
  assert.match(exam, /InteractiveLearningShell/);
});

test("exam panel supports practice check and certification submit", () => {
  const exam = read("components/partners-portal/CertifiedSalesPartnerExamPanel.tsx");
  assert.match(exam, /\/api\/certified-sales-partner\/academy\/start/);
  assert.match(exam, /\/api\/certified-sales-partner\/academy\/submit/);
  assert.match(exam, /\/api\/certified-sales-partner\/academy\/practice\/check/);
  assert.match(exam, /\/api\/certified-sales-partner\/academy\/certificate/);
});

test("training client loads eligible catalog and certificate share", () => {
  const hub = read("components/partners-portal/CertifiedSalesPartnerTrainingClient.tsx");
  assert.match(hub, /\/api\/certified-sales-partner\/academy\/courses/);
  assert.match(hub, /shareCertificate/);
  assert.match(hub, /onStartPractice/);
  assert.match(hub, /openQuiz\("certification"\)|openQuiz\("practice"\)/);
  assert.match(hub, /if \(!res\.ok \|\| data\.ready === false \|\| data\.error\)/);
  assert.match(hub, /setCatalogError\(true\)/);
  assert.match(hub, /catalogRetry/);
  assert.match(hub, /resolveAcademyHubNextAction/);
  assert.match(hub, /certifiedSalesPendingAccess/);
  assert.match(hub, /dispatchOpenKompis/);
  assert.match(hub, /sanitizeSellerAcademyReturnTo/);
  assert.match(hub, /kompis_web\.svg/);
  assert.match(hub, /kompis_bedrift\.svg/);
  assert.match(hub, /sales_partner\.svg/);
  assert.match(hub, /course\.artworkUrl \|\|/);
  assert.doesNotMatch(hub, /const art = course\.artworkUrl \|\| null/);
  assert.match(
    read("components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx"),
    /buildSellerAcademyHref/,
  );
  assert.doesNotMatch(hub, /F7F6F3/);
  assert.doesNotMatch(hub, /buildEligibleAcademyCatalog/);
});

test("PDF builder remains A4 landscape with QR verification", () => {
  const pdf = read("lib/certified-sales-partner/academy/certificate-pdf.ts");
  assert.match(pdf, /PAGE_WIDTH = 842/);
  assert.match(pdf, /PAGE_HEIGHT = 595/);
  assert.match(pdf, /QRCode/);
  assert.match(pdf, /buildCertificateVerifyUrl|verifyUrl/);
});
