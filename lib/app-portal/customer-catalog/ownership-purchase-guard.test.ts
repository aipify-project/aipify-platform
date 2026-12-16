import assert from "node:assert/strict";
import {
  evaluateOwnershipPurchaseGuard,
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

{
  const sorted = sortPlansWithFeaturedFirst([
    {
      id: "5gb",
      label: "5 GB",
      quota: "5 GB",
      quotaKind: "unit_count",
      annualRenewsQuotaMonthly: false,
      prices: [{ amount: 49, currency: "NOK", interval: "month", tax: "exclusive" }],
    },
    {
      id: "25gb",
      label: "25 GB",
      quota: "25 GB",
      quotaKind: "unit_count",
      annualRenewsQuotaMonthly: false,
      featured: true,
      prices: [{ amount: 179, currency: "NOK", interval: "month", tax: "exclusive" }],
    },
  ]);
  assert.equal(sorted[0]?.id, "25gb");
}

console.log("ownership-purchase-guard.test.ts: ok");
