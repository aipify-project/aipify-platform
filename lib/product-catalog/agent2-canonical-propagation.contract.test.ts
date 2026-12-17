/**
 * Agent 2 — canonical product / GLC / isolation propagation locks.
 * File-graph + contract evidence for A1/A7 integration (not authenticated E2E).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadAppStoreCoreProducts } from "./core-products";
import { PRODUCT_CONTENT_LOCALES } from "./locale-media-core";
import { CANONICAL_PRODUCT_REGISTRY } from "./registry";

const ROOT = process.cwd();

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

test("propagation: Platform / APP / Seller / License / Kompis consume shared Core paths", () => {
  const consumers: Array<{ path: string; mustMatch: RegExp }> = [
    {
      path: "lib/product-catalog/load-app-software-catalog.ts",
      mustMatch: /buildUnifiedCatalog/,
    },
    {
      path: "lib/platform-kompis/load-app-catalog-for-ask.ts",
      mustMatch: /loadAppSoftwareCatalog|buildCustomerCatalog/,
    },
    {
      path: "lib/sales-partner-commercial-product/seller-aipify-catalog-load.ts",
      mustMatch:
        /buildPartnerStorefrontViewModel|loadPartnerProductVariantsBundle|enrichCatalogProductsWithApprovedMedia/,
    },
    {
      path: "lib/product-catalog/admin-grant-policy.ts",
      mustMatch: /grantable|resolveAdminGrantEligibility/,
    },
    {
      path: "lib/platform-kompis/authorized-live-evidence.ts",
      mustMatch: /parsePlatformOverviewProducts|getCanonicalProduct|loadSellerPartnerEvidence/,
    },
    {
      path: "components/platform/sellers/ProductShopifyEditor.tsx",
      // Dynamic GLC locales (Agent 1/2) — never a closed local constant-only path.
      mustMatch: /PRODUCT_CONTENT_LOCALES|listProductContentLocaleIds/,
    },
  ];

  for (const row of consumers) {
    const body = read(row.path);
    assert.match(body, row.mustMatch, `${row.path} missing ${row.mustMatch}`);
  }

  assert.ok(CANONICAL_PRODUCT_REGISTRY.length >= 11);
  assert.ok(PRODUCT_CONTENT_LOCALES.length >= 7);
});

test("isolation: APP Core product loader strips commission from customer payloads", async () => {
  const src = read("lib/product-catalog/core-products.ts");
  assert.match(src, /APP surface must never carry partner commission/);
  assert.match(src, /fixedCommissionAmount:\s*null/);

  const missing = await loadAppStoreCoreProducts({
    rpc: async () => ({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function" },
    }),
  });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, "missing");
});

test("isolation: seller Partner evidence forbids cross-tenant invent + exam keys", () => {
  const ask = read("lib/platform-kompis/ask.ts");
  assert.match(ask, /merchant_sales_partner/);
  assert.match(ask, /loadSellerPartnerEvidence/);
  assert.match(ask, /loadPlatformCommercialCatalogEvidence/);

  const guidance = read("lib/platform-kompis/seller-workspace-guidance.ts");
  assert.match(guidance, /never another tenant/i);
  assert.match(guidance, /Exam answer keys are never shared/i);
});

test("GLC: product editor must not declare a parallel seven-locale array literal", () => {
  const editor = read("components/platform/sellers/ProductShopifyEditor.tsx");
  assert.doesNotMatch(
    editor,
    /const CONTENT_LOCALES = \["en", "no", "sv", "da", "pl", "uk", "es"\]/,
  );
  // Shared Core locale source — static PRODUCT_CONTENT_LOCALES or dynamic GLC list.
  assert.match(editor, /PRODUCT_CONTENT_LOCALES|listProductContentLocaleIds/);
});
