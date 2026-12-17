/**
 * Agent 7 commission administration complete V1 — UI contract.
 * No Production SQL. Shared modal is the only commission editor.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

test("shared ProductCommissionAdminModal exists and uses Core variants writer", () => {
  const modal = read("components/shared/product-admin/ProductCommissionAdminModal.tsx");
  assert.match(modal, /ProductCommissionAdminModal/);
  assert.match(modal, /\/api\/platform\/sellers\/products\/variants/);
  assert.match(modal, /createPortal/);
  assert.match(modal, /adminNotes|encodeCommissionAdminTermsNotes/);
});

test("Platform product register opens modal — no commission-rates redirect", () => {
  const live = read("components/platform/sellers/CertifiedSellersLivePanel.tsx");
  assert.match(live, /ProductCommissionAdminModal/);
  assert.match(live, /setCommissionProductKey/);
  assert.doesNotMatch(
    live,
    /action === "commission"[\s\S]{0,120}router\.push\(`\/platform\/sellers\/commission-rates/,
  );
});

test("commission-rates overview uses shared modal Edit action", () => {
  const ops = read("components/platform/sellers/CertifiedSellersOpsPanel.tsx");
  assert.match(ops, /onEditCommission/);
  assert.match(ops, /ProductCommissionAdminModal/);
  assert.match(ops, /buildCommissionRatesOverviewStats/);
});

test("merchant product commission menu opens shared modal", () => {
  const panel = read(
    "components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx",
  );
  assert.match(panel, /ProductCommissionAdminModal/);
  assert.match(panel, /merchantDraftToVariantDefinitions/);
  assert.match(panel, /action === "commission"/);
});

test("register menu strips commission href so modal onAction runs", () => {
  const table = read("components/platform/sellers/UnifiedProductRegisterTable.tsx");
  assert.match(table, /item\.id === "commission"/);
  assert.match(table, /href: undefined/);
});
