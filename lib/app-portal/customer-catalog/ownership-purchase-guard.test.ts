import assert from "node:assert/strict";
import {
  evaluateOwnershipPurchaseGuard,
  resolvePopularPlanId,
  sortPlansByPriceAscending,
  sortPlansWithFeaturedFirst,
} from "./ownership-purchase-guard";

{
  const g = evaluateOwnershipPurchaseGuard({
    product: {
      state: "active",
      lifetime: false,
      currentPlanId: "pro",
      checkoutEnabled: true,
    },
    selectedPlanId: "starter",
  });
  assert.equal(g.owned, true);
  assert.equal(g.isCurrentPlan, false);
  // Higher/other plan selection stays eligible for upgrade when checkout is open.
  assert.equal(g.mayOfferPurchase, true);
}

{
  const g = evaluateOwnershipPurchaseGuard({
    product: {
      state: "active",
      lifetime: false,
      currentPlanId: "starter",
      checkoutEnabled: true,
    },
    selectedPlanId: "business",
  });
  assert.equal(g.owned, true);
  assert.equal(g.isCurrentPlan, false);
  assert.equal(g.mayOfferPurchase, true);
}

{
  const g = evaluateOwnershipPurchaseGuard({
    product: {
      state: "active",
      lifetime: false,
      currentPlanId: "starter",
      checkoutEnabled: true,
    },
    selectedPlanId: "starter",
  });
  assert.equal(g.isCurrentPlan, true);
  assert.equal(g.mayOfferPurchase, false);
}

{
  const g = evaluateOwnershipPurchaseGuard({
    product: {
      state: "not_licensed",
      lifetime: false,
      currentPlanId: null,
      checkoutEnabled: true,
    },
    selectedPlanId: "starter",
  });
  assert.equal(g.mayOfferPurchase, true);
}

{
  const g = evaluateOwnershipPurchaseGuard({
    product: {
      state: "not_licensed",
      lifetime: false,
      currentPlanId: "starter",
      checkoutEnabled: true,
    },
    selectedPlanId: "starter",
  });
  assert.equal(g.isCurrentPlan, true);
  assert.equal(g.mayOfferPurchase, false);
}

const samplePlans = [
  {
    id: "5gb",
    label: "5 GB",
    quota: "5 GB",
    quotaKind: "unit_count" as const,
    annualRenewsQuotaMonthly: false,
    prices: [{ amount: 49, currency: "NOK", interval: "month" as const, tax: "exclusive" as const }],
  },
  {
    id: "25gb",
    label: "25 GB",
    quota: "25 GB",
    quotaKind: "unit_count" as const,
    annualRenewsQuotaMonthly: false,
    featured: true,
    prices: [{ amount: 179, currency: "NOK", interval: "month" as const, tax: "exclusive" as const }],
  },
  {
    id: "50gb",
    label: "50 GB",
    quota: "50 GB",
    quotaKind: "unit_count" as const,
    annualRenewsQuotaMonthly: false,
    prices: [{ amount: 299, currency: "NOK", interval: "month" as const, tax: "exclusive" as const }],
  },
];

{
  const ordered = sortPlansByPriceAscending(samplePlans);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ["5gb", "25gb", "50gb"],
  );
}

{
  const sorted = sortPlansWithFeaturedFirst(samplePlans);
  assert.equal(sorted[0]?.id, "25gb");
}

{
  const ordered = sortPlansByPriceAscending(samplePlans.map(({ featured, ...rest }) => rest));
  assert.equal(resolvePopularPlanId(ordered), "25gb");
}

{
  const ordered = sortPlansByPriceAscending(samplePlans);
  assert.equal(resolvePopularPlanId(ordered), "25gb");
}

console.log("ownership-purchase-guard.test.ts: ok");
