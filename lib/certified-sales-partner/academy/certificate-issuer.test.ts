import assert from "node:assert/strict";
import test from "node:test";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import {
  aipifyPlatformCertificateIssuer,
  resolveCertificateIssuer,
} from "./certificate-issuer";

test("platform tracks resolve to Aipify Group AS with logo", () => {
  const issuer = resolveCertificateIssuer({ productKey: "kompis_web" });
  assert.ok(issuer);
  assert.equal(issuer.kind, "platform");
  assert.equal(issuer.legalCompanyName, COMPANY_CONFIG.legalCompanyName);
  assert.equal(issuer.logoAssetName, "aipify-logo-dark.png");
});

test("company tracks require explicit non-Aipify issuer", () => {
  assert.equal(resolveCertificateIssuer({ productKey: "merchant_course_x" }), null);
  assert.equal(
    resolveCertificateIssuer({
      productKey: "merchant_course_x",
      companyIssuer: {
        legalCompanyName: COMPANY_CONFIG.legalCompanyName,
        organizationNumber: COMPANY_CONFIG.organizationNumber,
        country: COMPANY_CONFIG.country,
      },
    }),
    null,
  );
  const merchant = resolveCertificateIssuer({
    productKey: "merchant_course_x",
    companyIssuer: {
      legalCompanyName: "Example Merchant AS",
      organizationNumber: "123456789",
      country: "Norway",
    },
    companyLogoAssetName: null,
  });
  assert.ok(merchant);
  assert.equal(merchant.kind, "company");
  assert.equal(merchant.legalCompanyName, "Example Merchant AS");
  assert.equal(merchant.logoAssetName, null);
});

test("aipifyPlatformCertificateIssuer matches COMPANY_CONFIG", () => {
  const issuer = aipifyPlatformCertificateIssuer();
  assert.equal(issuer.legalCompanyName, "Aipify Group AS");
});
