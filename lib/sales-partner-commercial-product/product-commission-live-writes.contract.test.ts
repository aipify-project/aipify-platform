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

console.log("product-commission-live-writes.contract.test.ts: ok");
