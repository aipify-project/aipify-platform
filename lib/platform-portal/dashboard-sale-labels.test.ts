import assert from "node:assert/strict";
import {
  localizeDashboardSalePaymentStatus,
  localizeDashboardSaleProduct,
  normalizeDashboardSaleProductKey,
} from "./dashboard-sale-labels";

assert.equal(normalizeDashboardSaleProductKey("sales_partner_commercial"), "sales_partner");
assert.equal(normalizeDashboardSaleProductKey("kompis_web"), "kompis_web");

const productLabels = {
  sales_partner: "Sales Partner",
  kompis_web: "Kompis Web",
  kompis_bedrift: "Kompis Bedrift",
};

assert.equal(
  localizeDashboardSaleProduct({
    productKey: "sales_partner_commercial",
    labels: productLabels,
    unknownLabel: "Unknown product",
  }),
  "Sales Partner",
);

assert.equal(
  localizeDashboardSaleProduct({
    productKey: "unknown_sku",
    labels: productLabels,
    unknownLabel: "Unknown product",
  }),
  "Unknown product",
);

assert.equal(
  localizeDashboardSaleProduct({
    productKey: "kompis_web_extra_domain",
    labels: productLabels,
    unknownLabel: "Unknown product",
  }),
  "Kompis Web",
);

assert.equal(
  localizeDashboardSaleProduct({
    productKey: "kompis_bedrift_extra_employee",
    labels: productLabels,
    unknownLabel: "Unknown product",
  }),
  "Kompis Bedrift",
);

assert.equal(
  localizeDashboardSalePaymentStatus({
    paymentStatus: "paid",
    labels: { paid: "Paid", pending: "Pending" },
    unknownLabel: "Unknown",
  }),
  "Paid",
);

assert.equal(
  localizeDashboardSalePaymentStatus({
    paymentStatus: "stripe",
    labels: { paid: "Paid" },
    unknownLabel: "Unknown",
  }),
  "Unknown",
);

console.log("dashboard-sale-labels.test.ts: ok");
