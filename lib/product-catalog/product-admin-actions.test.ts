import assert from "node:assert/strict";
import {
  buildProductAdminActionItems,
  importProductAdminHrefs,
  merchantProductAdminHrefs,
  platformProductAdminHrefs,
  type ProductAdminActionLabels,
} from "./product-admin-actions";

const labels: ProductAdminActionLabels = {
  menuAria: "Product actions",
  edit: "Edit",
  commission: "Commission",
  stats: "Sales statistics",
  preview: "Preview",
  moveUp: "Move up",
  moveDown: "Move down",
  pause: "Pause",
  activate: "Activate",
  archive: "Archive",
  delete: "Delete",
  moveUnavailable: "Ordering is not available yet.",
  destructiveUnavailable: "Only unused drafts can be removed this way.",
  channelUnavailable: "Channel update is not available.",
};

const items = buildProductAdminActionItems(labels, {
  productKey: "kompis_web",
  salePublished: true,
  canReorder: false,
  canToggleSaleChannel: true,
  hrefs: platformProductAdminHrefs("kompis_web"),
});

assert.equal(items.find((i) => i.id === "edit")?.href, "/platform/sellers/products/kompis_web");
assert.equal(
  items.find((i) => i.id === "commission")?.href,
  "/platform/sellers/commission-rates?product=kompis_web",
);
assert.equal(
  items.find((i) => i.id === "stats")?.href,
  "/platform/sellers/commissions?product=kompis_web",
);
assert.equal(items.find((i) => i.id === "pause")?.availability.kind, "enabled");
assert.equal(items.find((i) => i.id === "moveUp")?.availability.kind, "disabled");
assert.equal(items.find((i) => i.id === "delete")?.availability.kind, "disabled");
assert.equal(items.find((i) => i.id === "archive")?.availability.kind, "disabled");
assert.equal(items.find((i) => i.id === "delete")?.tone, "destructive");

const merchant = merchantProductAdminHrefs("design_pack");
assert.match(merchant.preview, /view=seller/);
assert.match(merchant.commission, /focus=commission/);
assert.deepEqual(importProductAdminHrefs("kompis_web"), platformProductAdminHrefs("kompis_web"));

const archived = buildProductAdminActionItems(labels, {
  productKey: "kompis_web",
  salePublished: true,
  canArchive: true,
  hrefs: platformProductAdminHrefs("kompis_web"),
});
assert.equal(archived.find((i) => i.id === "archive")?.availability.kind, "enabled");

const activateItems = buildProductAdminActionItems(labels, {
  productKey: "design_pack",
  salePublished: false,
  canToggleSaleChannel: false,
  hrefs: merchant,
});
assert.equal(activateItems.find((i) => i.id === "activate")?.availability.kind, "disabled");

console.log("product-admin-actions.test.ts: ok");
