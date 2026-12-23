import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

const loader = read("lib/sales-partner-commercial-product/seller-authorized-companies-load.ts");
assert.match(loader, /membership_status/);
assert.match(loader, /readSellerAuthorizedCompaniesPayload/);
assert.match(loader, /authorized_companies_projection_partial/);
assert.match(loader, /merchant_membership_tables_unavailable/);
assert.match(loader, /isActiveSellerAuthorizedCompany/);

const products = read("app/app/sales-partner/products/page.tsx");
assert.match(products, /readSellerAuthorizedCompaniesForPanel/);
assert.match(products, /if \(!companiesRead\.ok\)/);
assert.match(products, /if \(!merchantCatalog\.ok\)/);
assert.doesNotMatch(products, /loadSellerAuthorizedCompaniesForPanel/);

const overlay = read("lib/sales-partner-commercial-product/public-seller-catalog-overlay.ts");
assert.match(overlay, /aipifyLifecycle === "temporarily_unavailable"/);
assert.match(overlay, /coreReady: input\.catalog\.coreReady/);
assert.doesNotMatch(overlay, /coreReady: input\.catalog\.coreReady \|\| Boolean\(input\.profile\.profileId\)/);

const productsPanel = read(
  "components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx",
);
assert.match(
  productsPanel,
  /!showRecruitment && !showTemporaryUnavailable && filteredRows\.length === 0/,
);
assert.match(productsPanel, /sellerAipifyShowsTemporaryUnavailable/);

const links = read("app/app/sales-partner/links/page.tsx");
assert.match(links, /readSellerAuthorizedCompaniesForPanel/);
assert.match(links, /if \(!companiesRead\.ok\)/);
assert.match(links, /if \(!catalog\.ok\)/);
assert.doesNotMatch(links, /loadSellerAuthorizedCompaniesForPanel/);

for (const path of [
  "app/app/sales-partner/page.tsx",
  "app/app/sales-partner/leads/page.tsx",
  "app/app/sales-partner/customers/page.tsx",
  "app/app/sales-partner/commissions/page.tsx",
  "app/app/sales-partner/pipeline/page.tsx",
]) {
  const page = read(path);
  assert.match(page, /readSellerAuthorizedCompaniesForPanel/);
  assert.match(page, /if \(!companiesRead\.ok\)/);
  assert.doesNotMatch(page, /loadSellerAuthorizedCompaniesForPanel/);
}

const access = read("lib/app-commerce/commercial-panel-access.ts");
assert.match(access, /readSellerAuthorizedCompaniesForPanel/);
assert.match(access, /seller_authorized_companies_temporarily_unavailable/);
assert.match(access, /resolveMerchantSellerCompanyId/);

const ledger = read("lib/sales-partner-commercial-product/seller-merchant-ledger-load.ts");
assert.match(ledger, /readSellerAuthorizedCompaniesPayload/);
assert.doesNotMatch(ledger, /mapSellerAuthorizedCompaniesPayload/);

const materials = read("lib/sales-partner-commercial-product/seller-merchant-materials-load.ts");
assert.match(materials, /readSellerAuthorizedCompaniesPayload/);

const nav = read("lib/sales-partner-commercial-product/license-nav-access.ts");
assert.match(nav, /readSellerAuthorizedCompaniesForPanel/);
assert.match(nav, /companiesRead\.ok === true && companiesRead\.companies\.length > 0/);
assert.doesNotMatch(nav, /list_seller_authorized_companies/);

console.log("seller-authorized-companies-truth.contract.test.ts: ok");
