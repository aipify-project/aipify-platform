import assert from "node:assert/strict";
import test from "node:test";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { buildEligibleAcademyCatalog } from "./eligible-academy-catalog";

const platformIssuer = {
  kind: "platform" as const,
  legal_name: COMPANY_CONFIG.legalCompanyName,
  organization_number: COMPANY_CONFIG.organizationNumber,
  country: COMPANY_CONFIG.country,
};

test("missing Core catalog payload fails closed instead of inventing tracks", () => {
  const catalog = buildEligibleAcademyCatalog({ locale: "no" });
  assert.equal(catalog.usingFallback, false);
  assert.equal(catalog.ready, false);
  assert.equal(catalog.courses.length, 0);
  assert.equal(catalog.error, "catalog_unavailable");
});

test("Core denial does not fall back to Aipify tracks", () => {
  const catalog = buildEligibleAcademyCatalog({
    locale: "en",
    corePayload: { ok: false, error: "partner_not_eligible", courses: [] },
  });
  assert.equal(catalog.usingFallback, false);
  assert.equal(catalog.ready, false);
  assert.equal(catalog.courses.length, 0);
  assert.equal(catalog.error, "partner_not_eligible");
});

test("Core RPC payload maps company issuer without Aipify branding", () => {
  const catalog = buildEligibleAcademyCatalog({
    locale: "en",
    corePayload: {
      courses: [
        {
          course_key: "acme_sales_v1",
          product_key: "acme_widget",
          title: "Acme Widget Certification",
          summary: "Sell Acme",
          chapter_count: 4,
          exam_question_count: 20,
          pass_correct: 16,
          content_available: true,
          issuer: {
            kind: "company",
            legal_name: "Acme Merchant AS",
            organization_number: "999999999",
            country: "Norway",
          },
        },
        {
          course_key: "evil_aipify",
          product_key: "evil",
          title: "Should drop",
          issuer: {
            kind: "company",
            legal_name: COMPANY_CONFIG.legalCompanyName,
            organization_number: COMPANY_CONFIG.organizationNumber,
            country: COMPANY_CONFIG.country,
          },
        },
      ],
    },
  });
  assert.equal(catalog.usingFallback, false);
  assert.equal(catalog.courses.length, 1);
  assert.equal(catalog.courses[0]?.issuer.legalName, "Acme Merchant AS");
  assert.equal(catalog.courses[0]?.issuer.kind, "company");
  assert.equal(catalog.courses[0]?.issuer.organizationNumber, "999999999");
  assert.equal(catalog.courses[0]?.issuer.country, "Norway");
});

test("Core slug titles become localized course names", () => {
  const catalog = buildEligibleAcademyCatalog({
    locale: "no",
    corePayload: {
      ok: true,
      courses: [
        {
          course_key: "kompis_web_v1",
          product_key: "kompis_web",
          title: "kompis_web",
          summary: "",
          chapter_count: 0,
          exam_question_count: 0,
          pass_correct: 1,
          content_available: true,
          issuer: platformIssuer,
        },
      ],
    },
  });
  assert.equal(catalog.courses[0]?.title, "Kompis Web – Salgssertifisering");
  assert.equal(catalog.courses[0]?.productKey, "kompis_web");
});

test("English catalog titles match the live seller Academy Kompis brands", () => {
  const catalog = buildEligibleAcademyCatalog({
    locale: "en",
    corePayload: {
      ok: true,
      courses: [
        {
          course_key: "kompis_web_v1",
          product_key: "kompis_web",
          title: "kompis_web",
          issuer: platformIssuer,
        },
        {
          course_key: "kompis_bedrift_v1",
          product_key: "kompis_bedrift",
          title: "kompis_bedrift",
          issuer: platformIssuer,
        },
        {
          course_key: "sales_partner_v1",
          product_key: "sales_partner",
          title: "sales_partner",
          issuer: platformIssuer,
        },
      ],
    },
  });
  assert.deepEqual(
    catalog.courses.map((c) => c.title),
    [
      "Kompis Web – Sales certification",
      "Kompis Bedrift – Sales certification",
      "Sales Partner – Sales certification",
    ],
  );
});
