import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { LOCALES } from "@/lib/i18n/config";
import { buildCertificateMeta } from "./certificate";
import { academyCertificateTitle, academyCertificationPrefix } from "./product-labels";
import { certificatePdfCopy } from "./certificate";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const passedAt = "2026-11-25T10:30:00.000Z";

test("platform certificate titles follow the requested locale", () => {
  assert.equal(academyCertificateTitle("kompis_web", "en"), "Certified Aipify Sales Partner – Kompis Web");
  assert.equal(academyCertificateTitle("kompis_web", "no"), "Sertifisert Aipify Sales Partner – Kompis Web");
  for (const locale of LOCALES) {
    const title = academyCertificateTitle("kompis_bedrift", locale);
    const prefix = academyCertificationPrefix(locale);
    assert.ok(title.startsWith(prefix), `${locale} title`);
    assert.match(title, /Kompis Bedrift/);
    if (locale !== "en") {
      assert.notEqual(title, academyCertificateTitle("kompis_bedrift", "en"));
      assert.notEqual(certificatePdfCopy(locale, "kompis_web").title, certificatePdfCopy("en", "kompis_web").title);
    }
    const meta = buildCertificateMeta({
      fullName: "Ada Admin",
      passedAt,
      locale,
      productId: "sales_partner",
    });
    assert.equal(meta.productLabel, academyCertificateTitle("sales_partner", locale));
    assert.equal(meta.locale, locale);
  }
});

test("certificate PDF keeps the canonical public verify URL next to the QR", () => {
  const pdf = read("lib/certified-sales-partner/academy/certificate-pdf.ts");
  assert.match(pdf, /copy\.verify/);
  assert.match(pdf, /buildCertificateVerifyUrl\(meta\.verifyPath\)/);
  assert.match(pdf, /wrapText\(verifyUrl/);
  assert.match(pdf, /page\.drawText\(line,/);
  assert.doesNotMatch(pdf, /\$\{copy\.verify\} · \$\{displayRef\}/);
});

test("certificate PDF laurel rotation uses pdf-lib degrees", () => {
  const pdf = read("lib/certified-sales-partner/academy/certificate-pdf.ts");
  assert.match(pdf, /import \{ PDFDocument, degrees, rgb/);
  assert.match(pdf, /rotate: degrees\(side \* \(28 - i \* 8\)\)/);
  assert.doesNotMatch(pdf, /rotate: ["']degrees["']/);
});

test("certifications panel reads live pass rules and overall status without issuer gating", () => {
  const panel = read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx");
  assert.match(panel, /examQuestionCount/);
  assert.match(panel, /passCorrect/);
  assert.match(panel, /passScorePct/);
  assert.match(panel, /passRequirement/);
  assert.match(panel, /unknownRequirement/);
  assert.match(panel, /overallTitle/);
  assert.match(panel, /formatLedgerPercent/);
  assert.doesNotMatch(panel, /if \(!course\.productKey \|\| !course\.issuer\?\.legalName\) continue;/);
  assert.match(panel, /salesProductKey/);
  assert.doesNotMatch(panel, /\/kompis_web\?channel=referral_link/);
  assert.match(read("app/api/certified-sales-partner/academy/certificates/route.ts"), /loadCallerCertificatePassRequirements/);
  assert.doesNotMatch(read("lib/certified-sales-partner/academy/pass-requirement-load.ts"), /live_issued/);
  assert.match(panel, /catalogRequirementByProductKey/);
});

test("public certificate verification follows locale without English qualification leftovers", () => {
  const page = read("app/partners/academy/verify/[certificateId]/page.tsx");
  assert.match(page, /formatExamPassedAtDisplay/);
  assert.doesNotMatch(page, /\|\| "—"/);
  for (const locale of LOCALES) {
    const dict = JSON.parse(read(`locales/${locale}/partnersPortal.json`)) as {
      certifiedSalesPartner: {
        certifications: Record<string, string>;
        verify: Record<string, string>;
      };
    };
    const verify = dict.certifiedSalesPartner.verify;
    const signatureIntro = dict.certifiedSalesPartner.certifications.signatureIntro;
    for (const key of ["pageSubtitle", "notFoundBody", "backToProgram"]) {
      assert.ok(verify[key]?.trim(), `${locale} ${key}`);
    }
    assert.doesNotMatch(verify.pageSubtitle, /Certified Aipify Sales Partner/);
    assert.doesNotMatch(verify.backToProgram, /Certified Sales Partner/);
    if (locale === "en") {
      assert.match(signatureIntro, /Certified Aipify Sales Partner/);
    } else {
      assert.doesNotMatch(signatureIntro, /Certified Aipify Sales Partner/);
    }
    if (locale !== "en") {
      assert.notEqual(verify.pageSubtitle, JSON.parse(read("locales/en/partnersPortal.json")).certifiedSalesPartner.verify.pageSubtitle);
      assert.notEqual(verify.notFoundBody, JSON.parse(read("locales/en/partnersPortal.json")).certifiedSalesPartner.verify.notFoundBody);
    }
  }
  assert.equal(
    JSON.parse(read("locales/no/partnersPortal.json")).certifiedSalesPartner.verify.notFoundBody,
    "Ingen samsvarende sertifikat ble funnet for denne ID-en.",
  );
  assert.match(read("lib/certified-sales-partner/academy/certificate-pdf.ts"), /Org\.nr\./);
});

test("seller signature preview no longer uses dash placeholders or a Kompis Web-only badge label", () => {
  const preview = read("components/partners-portal/CertifiedSalesPartnerSignaturePreview.tsx");
  assert.doesNotMatch(preview, /partnerName \|\| "—"/);
  assert.doesNotMatch(preview, /companyName \|\| "—"/);
  assert.doesNotMatch(preview, /productLabel = "Kompis Web"/);
  assert.match(preview, /labels\.nameMissing/);
  assert.match(preview, /verifyLabel/);
  assert.match(preview, /salesPageLabel/);
  assert.doesNotMatch(preview, /break-all text-xs/);
  assert.match(read("lib/certified-sales-partner/academy/certificate-pdf.ts"), /Certificate of Achievement|copy\.title/);
  assert.match(read("lib/certified-sales-partner/academy/certificate-pdf.ts"), /drawAcademyFrame/);
  assert.match(read("lib/certified-sales-partner/academy/certificate.ts"), /Certificate of Achievement/);
  for (const locale of LOCALES) {
    const dict = JSON.parse(read(`locales/${locale}/partnersPortal.json`)) as {
      certifiedSalesPartner: { certifications: Record<string, string> };
    };
    for (const key of [
      "overallTitle",
      "overallPassed",
      "overallInProgress",
      "overallRemaining",
      "signatureNameMissing",
      "signatureCompanyMissing",
      "signatureVerifyLabel",
      "signatureSalesPage",
      "unknownRequirement",
    ]) {
      assert.ok(dict.certifiedSalesPartner.certifications[key]?.trim(), `${locale} ${key}`);
    }
    if (locale !== "en") {
      assert.notEqual(
        dict.certifiedSalesPartner.certifications.signatureSalesPage,
        JSON.parse(read("locales/en/partnersPortal.json")).certifiedSalesPartner.certifications.signatureSalesPage,
      );
    }
    if (locale !== "en") {
      assert.notEqual(
        dict.certifiedSalesPartner.certifications.overallTitle,
        JSON.parse(read("locales/en/partnersPortal.json")).certifiedSalesPartner.certifications.overallTitle,
      );
    }
  }
});
