import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/license-nav-access.ts"),
  "utf8",
);
const commercialRead = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/commercial-license-read.ts"),
  "utf8",
);
const productAccess = readFileSync(
  join(process.cwd(), "lib/commercial-packages/load-kompis-product-access.ts"),
  "utf8",
);

assert.match(src, /server-only/);
assert.match(src, /tenant_commercial/);
assert.match(src, /mayOperate/);
assert.match(src, /resolveSalesPartnerCommercialProductAccess/);
assert.match(src, /readTenantCommercialLicenseForOwner/);
assert.doesNotMatch(src, /source: "module"/);
assert.doesNotMatch(src, /is_tenant_module_enabled/);
assert.match(src, /growthAuthorized/);
assert.match(src, /commercialAuthorized/);
assert.match(src, /merchantSellerAuthorized/);
assert.match(src, /readSellerAuthorizedCompaniesForPanel/);
assert.match(src, /companiesRead\.ok === true && companiesRead\.companies\.length > 0/);
assert.doesNotMatch(src, /list_seller_authorized_companies/);
assert.doesNotMatch(src, /\(data as \{ companies: unknown\[\] \}\)\.companies\.length > 0/);
assert.match(src, /Dual membership is allowed/);
assert.match(src, /CSP Growth Partner identity must never mark the commercial product as licensed/);

assert.match(commercialRead, /createServiceRoleClient/);
assert.match(commercialRead, /get_sales_partner_program_license_snapshot|readSalesPartnerLicenseSnapshots/);
assert.match(commercialRead, /Never treat CSP identity as paid product ownership/);

assert.match(productAccess, /readTenantCommercialLicenseForOwner/);
assert.match(productAccess, /presentCommercialEntitlement/);
assert.doesNotMatch(productAccess, /resolveSalesPartnerNavAccess/);

console.log("license-nav-access.test.ts: ok");
