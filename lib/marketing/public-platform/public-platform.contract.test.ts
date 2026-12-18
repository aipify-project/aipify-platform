import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { computePublicSalesPartnerIllustration } from "./calculator";
import { buildPublicSalesPartnerPlanCards } from "./plans";
import { parsePublicPlatformLabels } from "./labels";
import { parseKompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";

const root = process.cwd();

{
  const ten = computePublicSalesPartnerIllustration({
    sellers: 10,
    salesPerSellerPerMonth: 3,
    averageOrderValue: 500,
    commissionPercent: 10,
  });
  assert.equal(ten.ok, true);
  if (ten.ok) {
    assert.equal(ten.grossTurnover, 15_000);
    assert.equal(ten.annualTurnover, 180_000);
    assert.equal(ten.commissionCost, 1_500);
    assert.equal(ten.afterCommission, 13_500);
  }

  const fifty = computePublicSalesPartnerIllustration({
    sellers: 50,
    salesPerSellerPerMonth: 3,
    averageOrderValue: 500,
    commissionPercent: 10,
  });
  assert.equal(fifty.ok, true);
  if (fifty.ok) {
    assert.equal(fifty.grossTurnover, 75_000);
  }

  assert.equal(
    computePublicSalesPartnerIllustration({
      sellers: -1,
      salesPerSellerPerMonth: 1,
      averageOrderValue: 1,
    }).ok,
    false,
  );
  assert.equal(
    computePublicSalesPartnerIllustration({
      sellers: 1.5,
      salesPerSellerPerMonth: 1,
      averageOrderValue: 1,
    }).ok,
    false,
  );
  const zero = computePublicSalesPartnerIllustration({
    sellers: 0,
    salesPerSellerPerMonth: 3,
    averageOrderValue: 500,
    commissionPercent: 10,
  });
  assert.equal(zero.ok, true);
  if (zero.ok) {
    assert.equal(zero.grossTurnover, 0);
    assert.equal(zero.annualTurnover, 0);
    assert.equal(zero.commissionCost, 0);
    assert.equal(zero.afterCommission, 0);
  }
  assert.equal(
    computePublicSalesPartnerIllustration({
      sellers: 2,
      salesPerSellerPerMonth: 1,
      averageOrderValue: 10,
      commissionPercent: 101,
    }).ok,
    false,
  );
}

{
  const plans = buildPublicSalesPartnerPlanCards();
  assert.ok(plans.some((p) => p.maxActiveSellers === 50 && p.bestChoice));
  assert.ok(plans.every((p) => p.purchaseUiAllowed === false));
  assert.ok(plans.every((p) => p.ctaMode === "unified_checkout"));
  assert.ok(
    plans.every((p) => p.checkoutHref.includes("/start?product=sales_partner_commercial")),
  );
  assert.ok(plans.every((p) => !p.checkoutHref.includes("/contact/support")));
}

{
  const marketing = JSON.parse(
    readFileSync(join(root, "locales/en/marketing.json"), "utf8"),
  ) as Record<string, unknown>;
  const labels = parsePublicPlatformLabels(marketing);
  assert.match(labels.salesPartner.title, /sales team/i);
  assert.equal(labels.hrefs.salesPartner, "/sales-partner?lang=en");
  assert.ok(labels.salesPartner.faqs.length >= 3);
  assert.ok(labels.salesPartner.howSteps.length >= 6);
  assert.ok(labels.salesPartner.integrationsTitle.length > 0);
  assert.ok(labels.salesPartner.featureItems.length >= 9);
  assert.match(labels.salesPartner.benefitsTitle, /sales team|salgsteam/i);
  assert.match(labels.salesPartner.plansTitle, /sales team|salgsteam|Capacity|Kapasitet/i);
  assert.doesNotMatch(JSON.stringify(labels.salesPartner), /Growth Partners/);
  assert.doesNotMatch(labels.salesPartner.shopifyStatus, /not labeled approved|internal future/i);
  assert.doesNotMatch(labels.salesPartner.finalBody, /inventing checkout/i);
  assert.ok(labels.salesPartner.experienceAdminTitle.length > 0);
  assert.ok(labels.salesPartner.plansFeatureSame.length > 0);

  const sales = parseKompisWebSalesLabels(marketing as never);
  assert.equal(sales.hrefs.salesPartner, "/sales-partner?lang=en");
  assert.ok(sales.nav.salesPartner.length > 0);
  assert.ok(sales.moreProducts.salesPartnerCta.length > 0);
}

{
  const layout = readFileSync(join(root, "app/(kompis-sales)/layout.tsx"), "utf8");
  assert.match(layout, /PublicAipifyKompisMount/);
  assert.match(layout, /Does not fork/);

  const home = readFileSync(join(root, "app/(kompis-sales)/page.tsx"), "utf8");
  assert.match(home, /KompisWebSalesPage/);
  assert.doesNotMatch(home, /PublicPlatformHome/);

  assert.ok(existsSync(join(root, "app/(kompis-sales)/sales-partner/page.tsx")));

  const spLanding = readFileSync(
    join(root, "components/marketing/public-platform/SalesPartnerLandingPage.tsx"),
    "utf8",
  );
  assert.match(spLanding, /KompisWebSalesChrome/);
  assert.match(spLanding, /kompis_mascot_idea_facing_in\.png/);
  assert.match(spLanding, /sp-ribbon/);
  assert.match(spLanding, /sp-plans-grid/);
  assert.match(spLanding, /sp-hero/);
  assert.doesNotMatch(spLanding, /PublicPlatformChrome/);
  assert.doesNotMatch(spLanding, /internal future idea/i);
  // Hero must reuse APP workspace mascot, not the SP product dashboard visual.
  assert.match(
    spLanding,
    /SP_HERO_MASCOT[\s\S]*kompis_mascot_idea_facing_in\.png/,
  );
}

console.log("public-platform.contract.test.ts: PASS");
