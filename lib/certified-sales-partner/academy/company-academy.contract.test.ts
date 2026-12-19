import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { buildCertificateMeta, CSP_CERTIFICATE_ID_PATTERN, deriveCspCertificateId, parseCspCertificateId } from "./certificate";
import { resolveCertificateIssuer } from "./certificate-issuer";
import { buildEligibleAcademyCatalog } from "./eligible-academy-catalog";
import { evaluateCompanyAcademySalesEligibility } from "./company-sales-eligibility";
import { publicQuestionFromCoreRow, companyQuestionId, parseCompanyQuestionRef } from "./core-question-parse";
import { isAcademyCertificateProductKey, isCompanyAcademyProductKey } from "./product-key";
import { buildCertifiedSellerBadges } from "../signature-badge";

const partnerId = "00000000-0000-4000-8000-000000000001";
const companyKey = "c_0123456789abcdef";

test("company product keys are accepted and platform keys stay platform", () => {
  assert.equal(isAcademyCertificateProductKey("kompis_web"), true);
  assert.equal(isCompanyAcademyProductKey("kompis_web"), false);
  assert.equal(isCompanyAcademyProductKey(companyKey), true);
  assert.equal(isAcademyCertificateProductKey("studio_" + "a".repeat(32)), false);
});

test("company certificate ids fit the public verify pattern and never use Aipify issuer", () => {
  const id = deriveCspCertificateId(partnerId, companyKey);
  assert.equal(CSP_CERTIFICATE_ID_PATTERN.test(id), true);
  assert.deepEqual(parseCspCertificateId(id), { productKey: companyKey, partnerId });
  assert.equal(resolveCertificateIssuer({ productKey: companyKey }), null);
  const meta = buildCertificateMeta(
    {
      fullName: "Ada Admin",
      passedAt: "2026-12-18T10:00:00.000Z",
      locale: "en",
      productId: companyKey,
      certificateId: id,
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
  assert.equal(meta.productName, "Merchant Product Course");
  assert.equal(meta.issuerKind, "company");
  assert.equal(meta.logoAssetName, null);
  assert.equal(meta.logoUrl, null);
  assert.match(meta.productLabel, /Example Merchant AS/);
  assert.doesNotMatch(meta.productLabel, /Aipify/);
});

test("company certificate metadata fails closed without org number", () => {
  assert.throws(
    () =>
      buildCertificateMeta(
        {
          fullName: "Ada Admin",
          passedAt: "2026-12-18T10:00:00.000Z",
          productId: companyKey,
          certificateId: deriveCspCertificateId(partnerId, companyKey),
        },
        {
          company: {
            legalCompanyName: "Example Merchant AS",
            organizationNumber: "",
            country: "Norway",
          },
          issuerKind: "company",
        },
      ),
    /org_number_missing|issuer_missing/,
  );
});

test("canonical Core question parser maps string and object option arrays without answer keys", () => {
  const fromStrings = publicQuestionFromCoreRow(
    {
      id: "11111111-1111-4111-8111-111111111111",
      position: 1,
      question_blocks: {
        locales: {
          en: { prompt: "Pick one", options: ["Alpha", "Beta"] },
        },
      },
    },
    "en",
  );
  assert.ok(fromStrings);
  assert.equal(fromStrings.options[0]?.id, "a");
  assert.equal(JSON.stringify(fromStrings).includes("correct"), false);

  const fromObjects = publicQuestionFromCoreRow(
    {
      id: "11111111-1111-4111-8111-111111111111",
      position: 2,
      question_blocks: {
        en: {
          prompt: "Pick one",
          options: [
            { id: "a", text: "Alpha" },
            { id: "b", text: "Beta" },
          ],
        },
      },
    },
    "en",
  );
  assert.equal(fromObjects?.options.length, 2);
  assert.equal(companyQuestionId(1, "11111111-1111-4111-8111-111111111111"), "cq_01");
  assert.deepEqual(parseCompanyQuestionRef("cq_01"), { position: 1, uuid: null });
});

test("catalog company issuer keeps Core organization id and drops Aipify branding", () => {
  const catalog = buildEligibleAcademyCatalog({
    locale: "en",
    blurbs: { kompis_web: "", kompis_bedrift: "", sales_partner: "" },
    corePayload: {
      courses: [
        {
          course_key: "merchant_course_v1",
          product_key: companyKey,
          title: "Merchant Product Course",
          content_available: true,
          issuer_organization_id: "00000000-0000-4000-8000-00000000a001",
          issuer: {
            kind: "company",
            legal_name: "Example Merchant AS",
            organization_number: "123456789",
            country: "Norway",
            organization_id: "00000000-0000-4000-8000-00000000a001",
          },
        },
      ],
    },
  });
  assert.equal(catalog.courses[0]?.issuerOrganizationId, "00000000-0000-4000-8000-00000000a001");
  assert.equal(catalog.courses[0]?.issuer.organizationNumber, "123456789");
});

test("company signature badges require company issuer map and keep three platform badges", () => {
  const platform = buildCertifiedSellerBadges({
    partnerActive: true,
    certifiedProductKeys: ["kompis_web", "kompis_bedrift", "sales_partner", companyKey],
    locale: "en",
  });
  assert.equal(platform.length, 3);

  const mixed = buildCertifiedSellerBadges({
    partnerActive: true,
    certifiedProductKeys: ["kompis_web", companyKey],
    locale: "en",
    issuerByProductKey: {
      [companyKey]: { kind: "company", name: "Example Merchant AS" },
    },
    productLabelByKey: { [companyKey]: "Merchant Product Course" },
  });
  assert.equal(mixed.length, 2);
  assert.match(mixed[1]?.text ?? "", /Example Merchant AS/);
  assert.doesNotMatch(mixed[1]?.text ?? "", /Aipify/);
});

test("company sales eligibility never unlocks Aipify attribution copy-link", () => {
  const missing = evaluateCompanyAcademySalesEligibility({
    productKey: companyKey,
    partnerApproved: true,
    certifications: [],
  });
  assert.equal(missing.eligible, false);
  assert.match(missing.certificationHref ?? "", /c_0123456789abcdef/);
  assert.match(missing.certificationHref ?? "", /\/app\/sales-partner\/academy/);
  assert.doesNotMatch(missing.certificationHref ?? "", /\/partners\/academy\/training/);
  const passed = evaluateCompanyAcademySalesEligibility({
    productKey: companyKey,
    partnerApproved: true,
    certifications: [{ productKey: companyKey, status: "passed" }],
  });
  assert.equal(passed.eligible, true);
});

test("protected company issuer SQL copies Studio questions into the canonical bank", () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), "supabase/candidates/20261218233000_csp_company_issuer_questions_v1.sql"),
    "utf8",
  );
  assert.match(sql, /_csp_company_issuer_identity/);
  assert.match(sql, /_csp_copy_studio_questions_to_core/);
  assert.match(sql, /insert into public\.csp_academy_questions/);
  assert.match(sql, /published = false/);
  assert.doesNotMatch(sql, /create or replace function public\.list_seller_authorized_companies/);
  assert.match(sql, /Never bind a company course to an Aipify platform product key/);
});
