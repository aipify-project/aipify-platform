import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSellerProductActionItems,
  SELLER_PRODUCT_ACTION_IDS,
  sellerCommissionTermsHref,
  sellerProductDetailHref,
  type SellerProductActionLabels,
} from "./seller-product-actions";
import type { SellerSalesProductRow } from "./seller-sales-products";

const labels: SellerProductActionLabels = {
  menuAria: "Product actions",
  viewProduct: "View product information",
  openSalesLink: "Open personal sales link",
  copySalesLink: "Copy personal sales link",
  viewCommissionTerms: "View commission terms",
  marketingMaterials: "Marketing materials",
  downloadImages: "Download authorized product images",
  copySalesDescription: "Copy approved sales description",
  productSalesStats: "My product sales statistics",
  productTraining: "Product training and certification",
  kompisHelp: "Get help from Buddy",
  linkUnavailable: "Link unavailable",
  descriptionUnavailable: "No description",
  imageUnavailable: "No image",
  commissionUnavailable: "Not configured",
};

function row(partial: Partial<SellerSalesProductRow> = {}): SellerSalesProductRow {
  return {
    productId: "kompis_web::standard::month",
    productKey: "kompis_web",
    companyId: "aipify",
    name: "Standard",
    thumbnailUrl: "/brand/kompis-web-product-visual.svg",
    approvedSalesDescription: "Approved copy",
    referencePriceLabel: "990 NOK",
    commissionLabel: "100 NOK — one-time, after first payment",
    commissionConfigured: true,
    commissionStatus: "configured",
    earningTrigger: "first_confirmed_payment",
    billingInterval: "month",
    variantKey: "standard",
    sortOrder: 0,
    productLinkPath: "/p/ABC12345/kompis_web",
    canPromote: true,
    availabilityStatus: "active_for_seller_sales",
    ...partial,
  };
}

test("seller action menu covers the required destinations without inventing stats", () => {
  const items = buildSellerProductActionItems({
    row: row(),
    labels,
    approvedSalesDescription: "Approved copy",
  });
  assert.deepEqual(
    items.map((i) => i.id),
    [...SELLER_PRODUCT_ACTION_IDS],
  );
  assert.equal(items.every((i) => i.availability.kind === "enabled"), true);
  assert.equal(
    items.find((i) => i.id === "view_product")?.href,
    sellerProductDetailHref("kompis_web"),
  );
  assert.equal(
    items.find((i) => i.id === "view_commission_terms")?.href,
    sellerCommissionTermsHref({ companyId: "aipify", productKey: "kompis_web" }),
  );
});

test("missing link / description / image disable only those actions", () => {
  const items = buildSellerProductActionItems({
    row: row({
      canPromote: false,
      productLinkPath: "",
      thumbnailUrl: null,
      approvedSalesDescription: null,
      commissionStatus: "missing",
      commissionConfigured: false,
      commissionLabel: "",
    }),
    labels,
    approvedSalesDescription: null,
  });
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.equal(byId.open_sales_link?.availability.kind, "disabled");
  assert.equal(byId.copy_sales_link?.availability.kind, "disabled");
  assert.equal(byId.download_images?.availability.kind, "disabled");
  assert.equal(byId.copy_sales_description?.availability.kind, "disabled");
  assert.equal(byId.view_commission_terms?.availability.kind, "disabled");
  assert.equal(byId.view_product?.availability.kind, "enabled");
  assert.equal(byId.product_sales_stats?.availability.kind, "enabled");
  assert.equal(byId.marketing_materials?.availability.kind, "enabled");
});
