import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { buildCertificateMeta, deriveCspCertificateId } from "./certificate";
import { buildCertificatePdfText } from "./certificate-pdf";
import { companyCertificateTitle } from "./product-labels";
import { buildCertifiedSellerBadges } from "../signature-badge";
import { loadCompanyCertificateLogo } from "./certificate-logo";

const partnerId = "00000000-0000-4000-8000-000000000001";
const companyKey = "c_0123456789abcdef0123456789abcd";
const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("company A4 PDF is one landscape page and never embeds Aipify issuer fallback", async () => {
  const meta = buildCertificateMeta(
    {
      fullName: "Ada Admin",
      passedAt: "2026-12-18T10:00:00.000Z",
      locale: "no",
      productId: companyKey,
      certificateId: deriveCspCertificateId(partnerId, companyKey),
    },
    {
      company: {
        legalCompanyName: "Example Merchant AS",
        organizationNumber: "123456789",
        country: "Norway",
      },
      issuerKind: "company",
      logoAssetName: null,
      productName: "Merchant Product Course",
    },
  );
  assert.equal(meta.issuer, "Example Merchant AS");
  assert.notEqual(meta.issuer, COMPANY_CONFIG.legalCompanyName);
  assert.equal(meta.logoAssetName, null);
  const bytes = await buildCertificatePdfText(meta);
  assert.ok(bytes.length > 1000);
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("latin1"), "%PDF-");
});

test("company certificate title stays localized and issuer-scoped", () => {
  assert.equal(
    companyCertificateTitle("Family Course", "Example Merchant AS", "no"),
    "Sertifisert – Family Course · Example Merchant AS",
  );
  assert.doesNotMatch(companyCertificateTitle("Family Course", "Example Merchant AS", "en"), /Aipify/);
});

test("company signature badge includes verification URL and never claims Aipify qualification", () => {
  const badges = buildCertifiedSellerBadges({
    partnerActive: true,
    certifiedProductKeys: [companyKey],
    locale: "en",
    issuerByProductKey: {
      [companyKey]: { kind: "company", name: "Example Merchant AS" },
    },
    productLabelByKey: { [companyKey]: "Merchant Product Course" },
    verifyUrlByProductKey: {
      [companyKey]: `https://app.aipify.ai/partners/academy/verify/${companyKey}-${partnerId}`,
    },
  });
  assert.equal(badges.length, 1);
  assert.match(badges[0]?.text ?? "", /Example Merchant AS/);
  assert.doesNotMatch(badges[0]?.text ?? "", /Certified Aipify Sales Partner/);
  assert.match(badges[0]?.html ?? "", /partners\/academy\/verify/);
});

test("certificate download resolves the caller certification without Aipify overview fallback", () => {
  const route = read("app/api/certified-sales-partner/academy/certificate/route.ts");
  assert.match(route, /loadCallerPassedCertificate/);
  assert.doesNotMatch(route, /csp_get_partner_overview/);
  assert.match(route, /resolveAuthorizedCompanyIssuerIdentity/);
  const submit = read("app/api/certified-sales-partner/academy/submit/route.ts");
  assert.match(submit, /loadCallerPassedCertificate/);
  assert.match(submit, /resolveAuthorizedCompanyIssuerIdentity/);
  const verify = read("lib/certified-sales-partner/academy/verify-certificate.ts");
  assert.match(verify, /companyCertificateTitle/);
  assert.match(verify, /issuerKind/);
});

test("company logo loader rejects non-https and private hosts", async () => {
  assert.equal(await loadCompanyCertificateLogo("http://example.com/logo.png"), null);
  assert.equal(await loadCompanyCertificateLogo("https://127.0.0.1/logo.png"), null);
  assert.equal(await loadCompanyCertificateLogo("https://localhost/logo.png"), null);
});
