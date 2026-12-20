import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_LEDGER,
  GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SHA256,
} from "../sales-partner-commercial-product/constants";
import {
  GROWTH_PARTNER_APP_ROUTE,
  GROWTH_PARTNERS_ROUTE,
} from "./constants";
import { parseGrowthPartnerSignupResult } from "./index";

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
const ROOT = process.cwd();

assert.equal(GROWTH_PARTNERS_ROUTE, "/growth-partners");
assert.equal(GROWTH_PARTNER_APP_ROUTE, "/app/sales-partner");

function loadSection(locale: string): Record<string, unknown> {
  const raw = JSON.parse(
    readFileSync(join(ROOT, "locales", locale, "marketing.json"), "utf8"),
  ) as { growthPartnersPageRedesign?: Record<string, unknown> };
  const section = raw.growthPartnersPageRedesign;
  assert.ok(section, `missing growthPartnersPageRedesign in ${locale}`);
  return section;
}

function leaves(value: unknown, path = ""): Array<[string, string]> {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => leaves(item, `${path}[${index}]`));
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      leaves(child, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

for (const locale of LOCALES) {
  const section = loadSection(locale);
  const form = section.form as Record<string, unknown>;
  const commission = section.commission as Record<string, unknown>;
  const portal = section.portalPreview as Record<string, unknown>;
  const meta = section.meta as Record<string, unknown>;

  assert.equal(typeof meta.title, "string");
  assert.equal(typeof meta.description, "string");
  assert.ok(Array.isArray(commission.rules) && (commission.rules as unknown[]).length >= 8);
  assert.equal(typeof commission.rulesTitle, "string");
  assert.equal(typeof portal.chromeLabel, "string");
  assert.equal(typeof form.signedInHint, "string");
  assert.equal(typeof form.signedOutHint, "string");
  assert.equal(typeof form.onboardingThanks, "string");
  assert.match(String(form.onboardingThanks), /\{firstName\}/);
  assert.equal(typeof form.onboardingThanksFallback, "string");
  assert.equal(typeof form.onboardingSetup, "string");
  assert.equal(typeof form.onboardingKompis, "string");
  assert.equal(typeof form.onboardingProgressLabel, "string");
  assert.equal(typeof form.onboardingMascotAlt, "string");
  assert.equal(typeof form.onboardingRequest, "string");
  assert.equal(typeof form.onboardingRequestKompis, "string");
  assert.equal(typeof form.onboardingReceived, "string");
  assert.match(String(form.signedInHint), /Welcome back|Velkommen tilbake|Välkommen tillbaka|Velkommen tilbage|Witamy ponownie|З поверненням|Bienvenido/i);
  assert.doesNotMatch(String(form.signedInHint), /Growth Partner/i);
  assert.doesNotMatch(String(form.signedOutHint), /Growth Partner/i);
  assert.equal(typeof form.errorExistingAccount, "string");
  assert.equal(typeof form.signInToContinueCta, "string");
  assert.doesNotMatch(String(form.termsLinkLabel), /Growth Partner/i);
  assert.equal(typeof form.errorEmailConfirmRequired, "string");
  assert.doesNotMatch(String(form.errorEmailConfirmRequired), /Growth Partner/i);
  assert.equal(typeof form.passwordStrength, "object");
  assert.equal(typeof form.intro, "string");
  assert.equal(typeof form.title, "string");

  const benefits = section.benefits as { items?: unknown[] };
  assert.ok(Array.isArray(benefits?.items) && benefits.items.length >= 6);
  const products = section.products as { items?: unknown[] };
  assert.ok(Array.isArray(products?.items) && (products.items?.length ?? 0) >= 1);
  const calculator = (commission as { calculator?: Record<string, unknown> }).calculator;
  assert.equal(typeof calculator?.title, "string");
  assert.equal(typeof calculator?.disclaimer, "string");

  const advisor = section.partnerAdvisor as Record<string, unknown> | undefined;
  if (advisor) {
    assert.equal(advisor.contactPath, "/contact/support");
  }

  const blob = JSON.stringify(section);
  assert.match(
    blob,
    /not guaranteed|ikke garantert|inte garanterad|ikke garanteret|nie jest gwarantowany|не гарантується|no están garantizados|Ingen inntektsgaranti|ingen inkomstgaranti|ingen indkomstgaranti|Is income guaranteed|Er inntekten garantert|Är inkomsten garanterad|Er indkomsten garanteret|Czy dochód jest gwarantowany|Чи гарантований дохід|¿Están garantizados los ingresos/i,
  );
  assert.doesNotMatch(blob, /\bincome is guaranteed\b/i);
  assert.match(blob, /Seller|selger|säljare|sælger|sprzedawc|продавц|vendedor/i);
  assert.match(
    blob,
    /no registration fee|ingen registrerings|ingen registreringsavgift|ingen registreringsafgift|registreringsavgift|opłaty rejestracyjnej|реєстраційного|cuota de registro|Free to apply|Gratis å søke|Gratis att ansöka|Gratis at ansøge|Bezpłatne zgłoszenie|Bezpłatne złożenie wniosku|Безкоштовна заявка|Solicitud gratuita/i,
  );

  if (locale === "no" || locale === "sv" || locale === "da") {
    assert.match(blob, /Kompis Web/);
    assert.doesNotMatch(blob, /Buddy Web/);
  } else if (locale !== "en") {
    assert.ok(blob.includes("Buddy") || blob.includes("Sales Partner") || blob.includes("Growth Partner"));
  }
}

const enLeaves = Object.fromEntries(leaves(loadSection("en")));
const noLeaves = Object.fromEntries(leaves(loadSection("no")));
const identicalLong = Object.entries(enLeaves).filter(
  ([key, value]) =>
    noLeaves[key] === value &&
    value.length > 20 &&
    !key.startsWith("partnerAdvisor.") &&
    !key.startsWith("form.businessRegistrationHelpers.") &&
    !key.startsWith("form.countryOptions.") &&
    !key.startsWith("form.passwordStrength.") &&
    !key.includes("Academy") &&
    !key.includes("Sales Partner") &&
    !key.endsWith("brandSignature") &&
    !key.endsWith("footerNote") &&
    !key.endsWith(".icon") &&
    !key.includes(".icon"),
);
assert.equal(
  identicalLong.length,
  0,
  `Norwegian page must not fall back to English copy; identical keys: ${identicalLong.map(([k]) => k).join(", ")}`,
);

assert.equal(parseGrowthPartnerSignupResult({ ok: true, redirect_path: "/app/growth-partner" }).ok, true);
assert.equal(parseGrowthPartnerSignupResult({ ok: true, redirect_path: "/app/growth-partner" }).redirectPath, "/app/growth-partner");
assert.equal(parseGrowthPartnerSignupResult({ ok: false, error: "x" }).ok, false);

const formSource = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx"),
  "utf8",
);
assert.match(formSource, /signInWithPassword/);
assert.match(formSource, /decideSellerSignIn/);
assert.match(formSource, /decideSellerSignUp/);
assert.doesNotMatch(formSource, /signInError\.status === 400/);
assert.match(formSource, /signedInEmail/);
assert.match(formSource, /DRAFT_KEY/);
assert.match(formSource, /sales_background/);
assert.match(formSource, /name="gender"/);
assert.match(formSource, /SellerOnboardingPopup/);
assert.match(formSource, /getSession\(\)/);
assert.match(formSource, /credentials: "include"/);
assert.doesNotMatch(formSource, /auth\.getUser\(\)/);
assert.match(formSource, /el instanceof HTMLInputElement/);
assert.doesNotMatch(formSource, /sessionStorage\.setItem\([^\)]*password/i);

const isolationSql = readFileSync(
  join(ROOT, "supabase/migrations/candidates/20261129191000_growth_partner_existing_app_tenant_isolation_v1.sql"),
  "utf8",
);
assert.equal(GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_LEDGER, "20261129191000");
assert.equal(
  GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SHA256,
  "b75d68b5c98d409b0e59a18f772e8f8fac4e548d8ae152bcd3733adaa2404c37",
);
assert.match(isolationSql, /LEDGER_VERSION=20261129191000/);
assert.match(isolationSql, /existing_app_tenant/);
assert.doesNotMatch(isolationSql, /\bDROP TABLE\b/i);
assert.doesNotMatch(isolationSql, /insert into\s+.*tenant_commercial/i);

const routeSource = readFileSync(
  join(ROOT, "app/(kompis-sales)/growth-partners/page.tsx"),
  "utf8",
);
assert.match(routeSource, /growthPartnersPageRedesign/);
assert.match(routeSource, /https:\/\/aipify\.ai\/growth-partners/);

console.log("growth-partner-signup/growth-partners-public-v9.contract.test.ts: ok");
