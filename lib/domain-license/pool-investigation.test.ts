import assert from "node:assert/strict";
import {
  DOMAIN_POOL_INVESTIGATION_V24_FACTS,
  buildDomainPoolInvestigation,
} from "./pool-investigation";
import {
  adminSchemaSupportsProduct,
  productsBlockedOnSalesPartnerAdminRpc,
} from "@/lib/app-commerce/admin-product-architecture-matrix";
import {
  EXTRA_SITE_PURCHASE_STATUS,
  resolveExtraSiteQuotePreviewFromCatalog,
} from "@/lib/kompis-multi-website/extra-site-quote-contract";
import { AGENT2_DOMAIN_CAPACITY_CONTRACT, AGENT3_COMMERCIAL_NOTIFICATION_CONTRACT } from "@/lib/app-commerce/agent2-agent3-activation-contracts";

{
  const facts = DOMAIN_POOL_INVESTIGATION_V24_FACTS;
  assert.equal(facts.pool.total, 3);
  assert.equal(facts.usage.usedConsumingSeats, 2);
  assert.equal(facts.usage.available, 1);
  assert.equal(facts.usage.removedCount, 1);
  assert.equal(facts.purchases.length, 2);
  assert.equal(facts.conclusions.purchasedCountMatchesAuditQuantitySum, true);
  assert.equal(facts.conclusions.anyPurchaseHasPaymentReference, false);
  assert.equal(facts.conclusions.paymentEventsLinked, false);
  assert.equal(facts.conclusions.capacityChangedByThisModule, false);
}

{
  const emptyPay = buildDomainPoolInvestigation({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    pool: { includedLicenses: 1, purchasedAdditionalLicenses: 0 },
    domains: [],
    purchases: [],
  });
  assert.equal(emptyPay.usage.available, 1);
}

assert.equal(adminSchemaSupportsProduct("sales_partner_commercial"), true);
assert.equal(adminSchemaSupportsProduct("kompis_web"), false);
assert.ok(productsBlockedOnSalesPartnerAdminRpc().includes("kompis_bedrift"));

{
  const preview = resolveExtraSiteQuotePreviewFromCatalog();
  assert.equal(preview.ok, true);
  if (preview.ok) {
    assert.equal(preview.ordinaryMonthlyMajor, 599);
    assert.equal(preview.extraSiteUnitMajor, 299.5);
    assert.equal(preview.purchaseEnabled, false);
    assert.equal(preview.stripePriceId, null);
    assert.equal(preview.previewOnly, true);
  }
  assert.equal(EXTRA_SITE_PURCHASE_STATUS.purchaseEnabled, false);
}

assert.equal(AGENT2_DOMAIN_CAPACITY_CONTRACT.purchaseCtaAllowed, false);
assert.equal(AGENT3_COMMERCIAL_NOTIFICATION_CONTRACT.agent1MaySend, false);

console.log("pool-investigation.test.ts: OK");
