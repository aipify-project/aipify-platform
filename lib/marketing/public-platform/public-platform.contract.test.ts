import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computePublicSalesPartnerIllustration } from "./calculator";
import { buildPublicSalesPartnerPlanCards } from "./plans";
import { parsePublicPlatformLabels } from "./labels";

const root = process.cwd();

{
  const ten = computePublicSalesPartnerIllustration({
    sellers: 10,
    salesPerSellerPerMonth: 20,
    averageOrderValue: 1000,
    commissionPercent: 10,
  });
  assert.equal(ten.ok, true);
  if (ten.ok) {
    assert.equal(ten.grossTurnover, 200_000);
    assert.equal(ten.commissionCost, 20_000);
  }

  const fifty = computePublicSalesPartnerIllustration({
    sellers: 50,
    salesPerSellerPerMonth: 20,
    averageOrderValue: 1000,
    commissionPercent: 10,
  });
  assert.equal(fifty.ok, true);
  if (fifty.ok) {
    assert.equal(fifty.grossTurnover, 1_000_000);
  }

  assert.equal(
    computePublicSalesPartnerIllustration({
      sellers: -1,
      salesPerSellerPerMonth: 1,
      averageOrderValue: 1,
    }).ok,
    false,
  );
}

{
  const plans = buildPublicSalesPartnerPlanCards();
  assert.ok(plans.some((p) => p.maxActiveSellers === 50 && p.bestChoice));
  assert.ok(plans.every((p) => p.purchaseUiAllowed === false));
  assert.ok(plans.every((p) => p.ctaMode === "interest"));
}

{
  const marketing = JSON.parse(
    readFileSync(join(root, "locales/en/marketing.json"), "utf8"),
  ) as Record<string, unknown>;
  const labels = parsePublicPlatformLabels(marketing);
  assert.match(labels.salesPartner.title, /sales team/i);
  assert.equal(labels.hrefs.salesPartner, "/sales-partner");
  assert.ok(labels.salesPartner.faqs.length >= 3);
}

{
  const layout = readFileSync(join(root, "app/(kompis-sales)/layout.tsx"), "utf8");
  assert.match(layout, /WebsiteCompanionAssistant/);
  assert.match(layout, /Does not fork/);
  assert.ok(
    require("node:fs").existsSync(join(root, "app/(kompis-sales)/sales-partner/page.tsx")),
  );
}

console.log("public-platform.contract.test.ts: PASS");
