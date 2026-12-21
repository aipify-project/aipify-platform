import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sanitizeGrowthDestination, sellerApplyHref } from "./destinations";
import { parsePublishedGrowthCards, resolvePublishedGrowthAudiences } from "./published-content";
import { resolveCountryGuidance } from "./country-guidance";
import { resolveAppGrowthSellerState, sellerAcademyCtaOpen } from "./seller-state";

assert.equal(sanitizeGrowthDestination("/app/store"), "/app/explore");
assert.equal(
  sanitizeGrowthDestination("/growth-partners#apply"),
  "https://aipify.ai/growth-partners#apply",
);
assert.equal(sanitizeGrowthDestination("https://evil.example/phish"), null);
assert.equal(sanitizeGrowthDestination("//evil.example"), null);
assert.equal(sanitizeGrowthDestination("javascript:alert(1)"), null);
assert.equal(sanitizeGrowthDestination("/login?next=https://evil.example"), null);

assert.equal(
  sellerApplyHref("no"),
  "https://aipify.ai/growth-partners?lang=no#apply",
);

const cards = parsePublishedGrowthCards(
  [
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seller program",
      summary: "Learn about selling Aipify products.",
      audience: "growth_partners",
      audience_filters: {
        placement: "seller_program",
        language: "no",
        cta_href: "/growth-partners#apply",
        cta_label: "Les mer",
      },
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      title: "Unsafe",
      summary: "Should be dropped",
      audience_filters: {
        placement: "seller_program",
        cta_href: "https://evil.example",
        cta_label: "Open",
      },
    },
  ],
  { locale: "no", country: "NO", audiences: ["growth_partners"] },
);
assert.equal(cards.length, 1);
assert.equal(cards[0]?.href, "https://aipify.ai/growth-partners#apply");

const customerOnly = parsePublishedGrowthCards(
  [
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seller program",
      summary: "Learn about selling Aipify products.",
      audience: "growth_partners",
      audience_filters: {
        placement: "seller_program",
        language: "no",
        cta_href: "/growth-partners#apply",
        cta_label: "Les mer",
      },
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      title: "Customer card",
      summary: "For app customers.",
      audience: "all_customers",
      audience_filters: {
        placement: "general",
        language: "no",
        cta_href: "/app/store",
        cta_label: "Open",
      },
    },
  ],
  { locale: "no", country: "NO", audiences: ["all_customers", "sellers_and_app_customers"] },
);
assert.equal(customerOnly.length, 1);
assert.equal(customerOnly[0]?.audience, "all_customers");
assert.deepEqual(
  resolvePublishedGrowthAudiences({ isCustomer: true, isTrial: false, isSeller: false }),
  ["all_customers", "sellers_and_app_customers"],
);
assert.deepEqual(
  resolvePublishedGrowthAudiences({ isCustomer: false, isTrial: false, isSeller: true }),
  ["sellers_and_app_customers", "growth_partners"],
);
assert.deepEqual(
  resolvePublishedGrowthAudiences({ isCustomer: false, isTrial: false, isSeller: false }),
  [],
);

assert.equal(resolveCountryGuidance("no").covered, true);
assert.equal(resolveCountryGuidance("").covered, false);
assert.equal(resolveCountryGuidance("ZZ").covered, false);
assert.equal(resolveCountryGuidance("english").country, null);
assert.equal(resolveCountryGuidance("en").covered, false);

assert.equal(resolveAppGrowthSellerState({ found: false }), "none");
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "certification_required", certificationStatus: "pending" }),
  "pending",
);
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "certified", certificationStatus: "pending" }),
  "approved",
);
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "approved", certificationStatus: "certified" }),
  "certified",
);
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "approved", certificationStatus: "passed" }),
  "certified",
);
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "approved", certificationStatus: "expired" }),
  "approved",
);
assert.equal(
  resolveAppGrowthSellerState({ found: true, partnerStatus: "approved", certificationStatus: "pending" }),
  "approved",
);
assert.equal(resolveAppGrowthSellerState({ found: true, partnerStatus: "suspended" }), "blocked");
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "certification_required" }), false);
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "applied" }), false);
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "under_review" }), false);
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "approved" }), true);
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "in_academy" }), true);
assert.equal(sellerAcademyCtaOpen({ found: true, partnerStatus: "certified" }), true);
assert.equal(sellerAcademyCtaOpen({ found: false, partnerStatus: "approved" }), false);

const growthKeys = [
  "sellerTitle",
  "sellerBody",
  "sellerCta",
  "sellerPendingTitle",
  "sellerApprovedTitle",
  "productTitle",
  "productCta",
  "countryTitle",
  "countryBody",
  "missingCountry",
] as const;
for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const shell = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/shell.json`), "utf8")) as {
    appGrowth?: Record<string, string>;
  };
  for (const key of growthKeys) {
    assert.equal(typeof shell.appGrowth?.[key], "string", `${locale}.${key}`);
    assert.ok(shell.appGrowth?.[key]?.trim(), `${locale}.${key} empty`);
  }
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as { portalStructure: { accountProfile: Record<string, string> } };
  assert.ok(portal.portalStructure.accountProfile.countryStartTitle, `${locale} countryStartTitle`);
  assert.ok(portal.portalStructure.accountProfile.countryStartBody?.trim(), `${locale} countryStartBody`);
  if (locale !== "en") {
    assert.equal(
      shell.appGrowth?.countryBody,
      portal.portalStructure.accountProfile.countryStartBody,
      `${locale} countryBody matches approved profile guidance`,
    );
  }
  const platform = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/platform.json`), "utf8")) as {
    globalAnnouncements: { form: Record<string, string> };
  };
  assert.ok(platform.globalAnnouncements.form.placement, `${locale} placement`);
  assert.ok(platform.globalAnnouncements.form.ctaHref, `${locale} ctaHref`);
}
assert.notEqual(
  JSON.parse(readFileSync(join(process.cwd(), "locales/no/shell.json"), "utf8")).appGrowth.sellerTitle,
  JSON.parse(readFileSync(join(process.cwd(), "locales/en/shell.json"), "utf8")).appGrowth.sellerTitle,
);
const pendingHomeTitles = {
  en: /under review/i,
  no: /under behandling/,
  sv: /under behandling/,
  da: /under behandling/,
  es: /en revisión/i,
  pl: /w trakcie rozpatrywania/,
  uk: /на розгляді/,
} as const;
for (const [locale, pattern] of Object.entries(pendingHomeTitles)) {
  const title = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/shell.json`), "utf8"))
    .appGrowth.sellerPendingTitle as string;
  assert.match(title, pattern, `${locale} sellerPendingTitle`);
  assert.doesNotMatch(
    title,
    /in progress|behandlas|en curso|w toku|розглядається|til vurdering/i,
    `${locale} sellerPendingTitle leftover`,
  );
}
assert.match(
  JSON.parse(readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"))
    .portalStructure.accountProfile.countryStartBody,
  /registrert virksomhet/,
);
assert.match(
  JSON.parse(readFileSync(join(process.cwd(), "locales/en/customer-app/portalStructure.json"), "utf8"))
    .portalStructure.accountProfile.countryStartBody,
  /registered business/,
);
assert.match(
  readFileSync(join(process.cwd(), "app/app/layout.tsx"), "utf8"),
  /customerApp\.portalStructure\.accountProfile\.countryStartBody/,
);

const api = readFileSync(join(process.cwd(), "app/api/app/growth-recommendations/route.ts"), "utf8");
assert.match(api, /getAuthenticatedUserFromSession/);
assert.match(api, /list_published_app_growth_recommendations/);
assert.match(api, /resolvePublishedGrowthAudiences/);
assert.match(api, /customer_denied/);
assert.doesNotMatch(api, /seller\?\.found !== true/);
const bind = readFileSync(join(process.cwd(), "app/api/app/bind-registration-source/route.ts"), "utf8");
assert.match(bind, /bindRegistrationAttribution/);
assert.doesNotMatch(bind, /searchParams|body\.organization/);

console.log("published-content.test.ts: ok");
