/**
 * Product and commission editors must use the server writer flag.
 * Client bundles cannot read Production merchant env gates.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const productPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx"),
  "utf8",
);
const rulesPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerCommissionRulesPanel.tsx"),
  "utf8",
);
const productRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/product-commissions/route.ts"),
  "utf8",
);

assert.doesNotMatch(productPanel, /PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED/);
assert.match(productPanel, /writesActivated/);
assert.match(productPanel, /publicationStatus: publish \? "published"/);
assert.match(productPanel, /id: editingId/);
assert.match(productPanel, /action: "archive"/);
assert.match(productPanel, /action: "unpublish"/);
assert.match(productPanel, /canToggleSaleChannel: writesActivated,/);
assert.match(productPanel, /SalesPartnerConfirmDialog/);
assert.match(productPanel, /body\?\.persisted !== true/);
assert.match(rulesPanel, /writesActivated/);
assert.doesNotMatch(rulesPanel, /MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED/);
const termsPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerSellerCommissionTermsAdminPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(termsPanel, /SELLER_COMMISSION_TERMS_WRITES_ACTIVATED/);
assert.match(productRoute, /writesActivated: true/);
assert.match(productRoute, /variantsRequested && variantsResult.variantsPersisted !== true/);
const rulesRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/commission-rules/route.ts"),
  "utf8",
);
assert.match(rulesRoute, /get_sales_partner_merchant_commission_rule/);
assert.match(rulesRoute, /readerReady/);
assert.match(rulesRoute, /status: 503/);
assert.match(productRoute, /unpublish_sales_partner_merchant_product/);
const termsRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/seller-commission-terms/route.ts"),
  "utf8",
);
const legacyTermsRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/commission-terms/route.ts"),
  "utf8",
);
function getHandlerSource(source: string): string {
  const start = source.indexOf("export async function GET");
  const end = source.indexOf("export async function PATCH");
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}
const termsGet = getHandlerSource(termsRoute);
const legacyTermsGet = getHandlerSource(legacyTermsRoute);
assert.match(termsGet, /SELLER_COMMISSION_TERMS_CORE_RPCS\.getWorkspace/);
assert.doesNotMatch(termsGet, /if \(!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED\)/);
assert.match(termsGet, /writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED/);
assert.match(legacyTermsGet, /SELLER_COMMISSION_TERMS_CORE_RPCS\.getWorkspace/);
assert.doesNotMatch(legacyTermsGet, /if \(!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED\)/);
assert.match(legacyTermsGet, /writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED/);

console.log("product-commission-live-writes.contract.test.ts: ok");
