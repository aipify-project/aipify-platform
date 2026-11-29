import assert from "node:assert/strict";
import {
  SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
  SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED,
  buildSalesPartnerProductAdminModel,
  isSalesPartnerTenantProductWritesActivated,
} from "./product-admin";

assert.equal(SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED, false);
assert.equal(isSalesPartnerTenantProductWritesActivated(), false);
assert.equal(SALES_PARTNER_PRODUCT_ADMIN_ROUTE, "/app/sales-partner/products");

const inactive = buildSalesPartnerProductAdminModel({ licenseActive: false });
assert.equal(inactive.emptyReason, "license_inactive");
assert.equal(inactive.catalogFound, false);
assert.equal(inactive.rows.length, 0);
assert.equal(inactive.writesActivated, false);

const empty = buildSalesPartnerProductAdminModel({ licenseActive: true, catalogRows: [] });
assert.equal(empty.emptyReason, "catalog_not_published");
assert.equal(empty.rows.length, 0);

const withRows = buildSalesPartnerProductAdminModel({
  licenseActive: true,
  catalogRows: [
    {
      productKey: "starter_plan",
      title: "Starter",
      subtitle: "Capacity for small teams",
      status: "active",
      offeredToSellers: true,
      licenseLevelKey: "starter",
      priceAvailable: true,
      priceLabel: "NOK 499",
      maxActiveSellers: 10,
    },
    {
      productKey: "missing_price",
      title: "Unpriced",
      priceAvailable: false,
      priceLabel: "0",
    },
  ],
});
assert.equal(withRows.catalogFound, true);
assert.equal(withRows.emptyReason, null);
assert.equal(withRows.rows.length, 2);
assert.equal(withRows.rows[0]!.capacityHint, 10);
assert.equal(withRows.rows[0]!.priceLabel, "NOK 499");
assert.equal(withRows.rows[1]!.priceAvailable, false);
assert.equal(withRows.rows[1]!.priceLabel, null);
assert.equal(withRows.layout?.stickySave, true);

console.log("sales-partner-commercial-product/product-admin.test.ts: ok");
