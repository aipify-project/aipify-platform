/**
 * Commerce activation + commercial product knowledge — sealed manifests only.
 */

import assert from "node:assert/strict";
import {
  COMMERCE_PRODUCT_ACTIVATION_POLICY_V3,
  getCommerceActivationRow,
  listPurchaseBlockedFamilies,
} from "./commerce-product-activation-policy";
import {
  getCommercialProductKnowledge,
  buildCommercialPlanComparisonAnswer,
} from "./commercial-product-knowledge";
import { listPublishedSalesCopy } from "../certified-sales-partner/sales-materials-catalog";
import { getCommercialJourneyReadinessV2 } from "./commercial-journey-readiness-v2";
import { ORDINARY_CUSTOMER_JOURNEY_HARD_RULES_V3 } from "./ordinary-customer-journey-contract";

{
  const blocked = listPurchaseBlockedFamilies();
  assert.ok(blocked.includes("design_pack"));
  assert.ok(blocked.includes("aipify_booking"));
  assert.ok(blocked.includes("aipify_rental"));
  assert.equal(getCommerceActivationRow("sales_partner").mayOpenPurchase, true);
  assert.equal(getCommerceActivationRow("aipify_booking").mayOpenPurchase, false);
  assert.equal(COMMERCE_PRODUCT_ACTIVATION_POLICY_V3.length, 6);
}

{
  const sp = getCommercialProductKnowledge("sales_partner", "en");
  assert.ok(sp.plans.length >= 8);
  assert.ok(sp.plans.every((p) => typeof p.unitAmountMinor === "number" && p.unitAmountMinor > 0));
  const bedrift = getCommercialProductKnowledge("kompis_bedrift", "no");
  assert.ok(bedrift.plans.length >= 4);
  const booking = getCommercialProductKnowledge("aipify_booking", "en");
  assert.equal(booking.mayOpenPurchase, false);
  assert.ok(booking.plans.length >= 12);
}

{
  const answer = buildCommercialPlanComparisonAnswer("sales_partner", "en");
  assert.ok(answer);
  assert.match(answer.answer, /Sales Partner/);
  assert.match(answer.answer, /NOK|kr/i);
  assert.doesNotMatch(answer.answer, /invent|TODO/i);
}

{
  const copy = listPublishedSalesCopy({ productKey: "sales_partner", locale: "en" });
  assert.equal(copy.length, 3);
  assert.ok(copy.some((c) => c.tone === "informative"));
}

{
  const readiness = getCommercialJourneyReadinessV2({
    NODE_ENV: "test",
  });
  assert.equal(readiness.gates.stripe_price_bind, "ready_code");
  assert.ok(!readiness.exactYesTokensRemaining.includes("YES_PRODUCTION_LIVE_STRIPE_PRICES"));
  assert.ok(
    readiness.exactYesTokensRemaining.includes("YES_AUTHORIZED_CUSTOMER_ORG"),
  );
  assert.ok(
    readiness.exactYesTokensRemaining.includes(
      "YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1",
    ),
  );
  assert.ok(
    !readiness.exactYesTokensRemaining.includes(
      "YES_PRODUCTION_PLATFORM_INVOICE_ECONOMIC_CLASSIFICATIONS_RLS_P0_V1_20261208",
    ),
  );
  assert.equal(readiness.gates.finance_rls_p0, "ready_code");
  assert.equal(readiness.overallComplete, false);
}

{
  assert.ok(ORDINARY_CUSTOMER_JOURNEY_HARD_RULES_V3.some((r) => /51 LIVE/.test(r)));
}

console.log("commerce-product-activation-policy.test.ts: ok");
