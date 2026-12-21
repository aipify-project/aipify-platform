import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { SELLER_ACADEMY_HUB_ROUTE } from "./seller-academy-journey";

const ACADEMY_CERTIFICATES_HERO_SRC = "/brand/academy/certificates-hero.webp";
const ACADEMY_CERTIFICATES_HERO_WIDTH = 1672;
const ACADEMY_CERTIFICATES_HERO_HEIGHT = 941;

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
const HERO_KEYS = ["heroEyebrow", "heroTitle", "heroDescription", "heroCta", "heroImageAlt"] as const;

test("Aipify seller certificates page renders the Academy hero before product status", () => {
  const page = read("app/app/sales-partner/certificates/page.tsx");
  const panel = read("components/partners-portal/CertifiedSalesPartnerPortalPanels.tsx");
  const hero = read("components/app/sales-partner/AcademyCertificatesHero.tsx");
  assert.match(page, /CertifiedSalesPartnerCertificationsPanel/);
  assert.match(page, /membershipOnly/);
  assert.match(page, /isMerchantSellerAccess/);
  assert.match(panel, /AcademyCertificatesHero/);
  const heroIndex = panel.indexOf("<AcademyCertificatesHero");
  const statusIndex = panel.indexOf('aria-labelledby="csp-certs-title"');
  assert.ok(heroIndex >= 0 && statusIndex > heroIndex);
  assert.match(hero, /SELLER_ACADEMY_HUB_ROUTE/);
  assert.equal(SELLER_ACADEMY_HUB_ROUTE, "/app/sales-partner/academy");
  assert.match(hero, /ACADEMY_CERTIFICATES_HERO_WIDTH = 1672/);
  assert.match(hero, /ACADEMY_CERTIFICATES_HERO_HEIGHT = 941/);
  assert.match(hero, /width=\{ACADEMY_CERTIFICATES_HERO_WIDTH\}/);
  assert.match(hero, /height=\{ACADEMY_CERTIFICATES_HERO_HEIGHT\}/);
  assert.match(hero, /object-contain/);
  assert.doesNotMatch(hero, /SAMPLE/);
  assert.match(hero, /heroImageAlt/);
});

test("company Academy pages do not render the Aipify seller certificates hero", () => {
  assert.doesNotMatch(read("app/app/academy/page.tsx"), /AcademyCertificatesHero/);
  assert.doesNotMatch(read("app/app/academy/studio/page.tsx"), /AcademyCertificatesHero/);
  assert.doesNotMatch(read("components/app/sales-partner/SalesPartnerSellerCertificatesClient.tsx"), /AcademyCertificatesHero/);
});

test("hero asset is a local optimized 16:9 image without cropping", () => {
  const assetPath = join(root, "public", ACADEMY_CERTIFICATES_HERO_SRC.replace(/^\//, ""));
  assert.equal(existsSync(assetPath), true);
  assert.equal(ACADEMY_CERTIFICATES_HERO_SRC.startsWith("http"), false);
  assert.equal(ACADEMY_CERTIFICATES_HERO_WIDTH, 1672);
  assert.equal(ACADEMY_CERTIFICATES_HERO_HEIGHT, 941);
  const bytes = readFileSync(assetPath);
  assert.ok(bytes.length > 20_000);
  assert.ok(bytes.length < 400_000);
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
});

test("certificates hero copy is localized in every active locale", () => {
  const norwegian = JSON.parse(read("locales/no/partnersPortal.json")) as {
    certifiedSalesPartner: { certifications: Record<string, string> };
  };
  assert.equal(norwegian.certifiedSalesPartner.certifications.heroEyebrow, "AIPIFY ACADEMY");
  assert.equal(norwegian.certifiedSalesPartner.certifications.heroTitle, "Din kompetanse. Dine muligheter.");
  assert.equal(
    norwegian.certifiedSalesPartner.certifications.heroDescription,
    "Som sertifisert Aipify Sales Partner representerer du Aipify med kunnskap, kvalitet og profesjonalitet.",
  );
  assert.equal(norwegian.certifiedSalesPartner.certifications.heroCta, "Gå til Aipify Academy");
  assert.equal(
    norwegian.certifiedSalesPartner.certifications.heroImageAlt,
    "Illustrasjonsbilde av fire personer i Aipify-T-skjorter som holder eksempler på Academy-sertifikater.",
  );
  for (const locale of LOCALES) {
    const dict = JSON.parse(read(`locales/${locale}/partnersPortal.json`)) as {
      certifiedSalesPartner: { certifications: Record<string, string> };
    };
    for (const key of HERO_KEYS) {
      const value = dict.certifiedSalesPartner.certifications[key];
      assert.ok(value?.trim(), `${locale} ${key}`);
    }
    if (locale !== "en") {
      assert.notEqual(
        dict.certifiedSalesPartner.certifications.heroTitle,
        JSON.parse(read("locales/en/partnersPortal.json")).certifiedSalesPartner.certifications.heroTitle,
      );
    }
  }
});
