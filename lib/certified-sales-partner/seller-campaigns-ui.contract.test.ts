import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { parseCspCampaignStats } from "../../components/partners-portal/csp-campaign-stats-client";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("campaign stats parser keeps measured zero and rejects a missing payload", () => {
  const parsed = parseCspCampaignStats({
    stats: {
      clicks: 0,
      registrations: 0,
      paidSales: 0,
      registeredSales: 0,
      earnedCommissionByCurrency: {},
      registrationConversion: { numerator: 0, denominator: 0, rate: null, calculable: false },
      paidConversion: { numerator: 0, denominator: 0, rate: null, calculable: false },
      links: [],
    },
  });
  assert.equal(parsed?.clicks, 0);
  assert.equal(parsed?.registrations, 0);
  assert.equal(parseCspCampaignStats({ stats: null }), null);
  assert.equal(parseCspCampaignStats({}), null);
});

test("campaign page keeps the canonical route, four tabs, and Core stats reader", () => {
  const page = read("app/app/sales-partner/links/page.tsx");
  const panel = read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx");
  const nav = read("lib/app-portal/canonical-nav/present-from-capabilities.ts");
  assert.match(page, /titleKey: "linksTitle"/);
  assert.match(page, /SellerCampaignHero/);
  assert.match(page, /campaignsHeroTitle/);
  assert.match(page, /campaignsHeroBody/);
  assert.doesNotMatch(page, /helpText:/);
  assert.match(page, /campaignsTabOverview/);
  assert.match(panel, /tab === "overview" \|\| tab === "mine"/);
  assert.doesNotMatch(panel, /copy\.intro/);
  assert.match(panel, /tabOverview/);
  assert.match(panel, /useCspCampaignStats/);
  assert.match(read("components/partners-portal/csp-campaign-stats-client.ts"), /\/api\/certified-sales-partner\/campaign-stats/);
  assert.match(panel, /labels\.productUnknown/);
  assert.match(panel, /storedProductKey\?\.trim\(\)/);
  assert.match(panel, /productKey\.trim\(\)/);
  assert.doesNotMatch(panel, /existing: \[\]/);
  assert.match(nav, /approvedSeller\.campaignsNav/);
  assert.doesNotMatch(read("locales/en/customer-app/portalStructure.json"), /"salesPartnerLinks": "Campaigns"/);
  assert.match(panel, /copy\.periodLabel/);
  assert.match(panel, /copy\.filterAny/);
  assert.match(panel, /\{ id: "all", label: copy\.filterAny \}/);
});

test("campaign hero uses the approved local photo, certificates layout, and localized copy", () => {
  const hero = read("components/app/sales-partner-commercial/SellerCampaignHero.tsx");
  const certificatesHero = read("components/app/sales-partner/AcademyCertificatesHero.tsx");
  const assetPath = join(process.cwd(), "public/brand/sales-partner/campaign-hero.webp");
  assert.match(hero, /\/brand\/sales-partner\/campaign-hero\.webp/);
  assert.match(hero, /object-contain/);
  assert.match(hero, /HomeKompisHelpButton/);
  assert.match(hero, /lg:grid-cols-\[minmax\(0,0\.42fr\)_minmax\(0,0\.58fr\)\]/);
  assert.match(hero, /gap-4 p-4 sm:gap-5 sm:p-5/);
  assert.match(hero, /lg:gap-8 lg:p-6/);
  assert.match(hero, /rounded-2xl/);
  assert.match(hero, /sizes="\(min-width: 1024px\) 58vw, 100vw"/);
  assert.match(hero, /className="h-auto w-full object-contain"/);
  assert.doesNotMatch(hero, /max-h-\[/);
  assert.doesNotMatch(hero, /min-h-\[220px\]/);
  assert.match(certificatesHero, /lg:grid-cols-\[minmax\(0,0\.42fr\)_minmax\(0,0\.58fr\)\]/);
  assert.match(certificatesHero, /className="h-auto w-full object-contain"/);
  assert.doesNotMatch(hero, /https?:\/\//);
  assert.equal(existsSync(assetPath), true);
  const bytes = readFileSync(assetPath);
  assert.ok(bytes.length > 20_000);
  assert.ok(bytes.length < 400_000);
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
  const norwegian = JSON.parse(read("locales/no/customer-app/growthPartners.json")) as {
    salesPartnerCommercial: { approvedSeller: Record<string, string> };
  };
  assert.equal(norwegian.salesPartnerCommercial.approvedSeller.campaignsHeroTitle, "Dine kampanjer. Dine resultater.");
  assert.equal(
    norwegian.salesPartnerCommercial.approvedSeller.campaignsHeroBody,
    "Opprett personlige kampanjer, nå nye kunder og se hvilke kanaler som gir deg de beste resultatene. Kompis hjelper deg med å finne nye salgsmuligheter.",
  );
  assert.equal(norwegian.salesPartnerCommercial.approvedSeller.linksKompisCta, "Få hjelp av Kompis");
  for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
    const dict = JSON.parse(read(`locales/${locale}/customer-app/growthPartners.json`)) as {
      salesPartnerCommercial: { approvedSeller: Record<string, string> };
    };
    for (const key of ["campaignsHeroTitle", "campaignsHeroBody", "campaignsHeroImageAlt"] as const) {
      assert.ok(dict.salesPartnerCommercial.approvedSeller[key]?.trim(), `${locale} ${key}`);
    }
  }
});
