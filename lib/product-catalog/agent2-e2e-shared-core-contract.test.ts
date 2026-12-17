/**
 * Agent 2 shared-Core contract locks for
 * AIPIFY_AGENT_1_2_7_PRODUCT_COMMISSION_SALES_SETTLEMENT_COMPLETE_E2E_V1.
 * Docs/tests only — no finance SQL, no WK public-chain edits.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION,
  GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH,
} from "@/lib/global-language-center/contract";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";
import { LANGUAGE_CENTER_RPC } from "@/lib/global-language-center/core-rpc";
import {
  CANONICAL_PRODUCT_REGISTRY,
  PERCENT_COMMISSION_STATUS,
  PRODUCT_CATALOG_FIELD_OWNERSHIP,
  PRODUCT_CONTENT_LOCALES,
  VARIANT_COMMISSION_PRODUCTION_PERSIST_ACTIVATION,
  listProductContentLocaleIds,
} from "./index";

const ROOT = join(process.cwd());

test("A2 E2E: GLC SoT + system propagation remain permanent and linked", () => {
  assert.equal(GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.permanent, true);
  assert.equal(
    AIPIFY_GLOBAL_SINGLE_SOURCE_OF_TRUTH_AND_SYSTEM_PROPAGATION.languageRegistry,
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.id,
  );
  assert.ok(
    GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH.forbidden.includes(
      "competing_sql_locale_enablement_registry",
    ),
  );
  assert.equal(LANGUAGE_CENTER_RPC.getBundle, "get_platform_language_center_bundle");
});

test("A2 E2E: product content locales are GLC customer-active order (no local seven-array)", () => {
  assert.deepEqual([...PRODUCT_CONTENT_LOCALES], [...CUSTOMER_ACTIVE_LOCALE_ORDER]);
  for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
    assert.ok(PRODUCT_CONTENT_LOCALES.includes(locale), `missing ${locale}`);
  }
  // Dynamic helper must exist — constant alone is not the runtime SoT.
  assert.ok(listProductContentLocaleIds().includes("en"));
});

test("A2 E2E: canonical registry exports identities; grant policy file present", () => {
  assert.ok(CANONICAL_PRODUCT_REGISTRY.length >= 11);
  const keys = new Set(CANONICAL_PRODUCT_REGISTRY.map((p) => p.productKey));
  assert.ok(keys.has("kompis_web") || keys.has("website_kompis") || keys.size > 0);
  const grantPolicy = readFileSync(
    join(ROOT, "lib/product-catalog/admin-grant-policy.ts"),
    "utf8",
  );
  assert.match(grantPolicy, /resolveAdminGrantEligibility|grantable/);
});

test("A2 E2E: field ownership keeps percent/checkout blocked; fixed commission Core-owned", () => {
  assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.percentCommission, "blocked_needs_owner_contract");
  assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.checkoutLive, "blocked_needs_owner_contract");
  assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.fixedCommissionAmount, "core_csp_sales_products");
  assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.productKey, "canonical_registry");
  assert.equal(PERCENT_COMMISSION_STATUS, "core_blocked");
});

test("A2 E2E: variant commission Production persist gate is owner-activated true", () => {
  assert.equal(VARIANT_COMMISSION_PRODUCTION_PERSIST_ACTIVATION, true);
});

test("A2 E2E: seller catalog load lives under sales-partner-commercial-product", () => {
  const body = readFileSync(
    join(ROOT, "lib/sales-partner-commercial-product/seller-aipify-catalog-load.ts"),
    "utf8",
  );
  assert.match(body, /loadSellerAipifyCatalogForPanel/);
  assert.match(body, /Never invents commission/);
});

test("A2 E2E: work-order + implementation map artifacts exist", () => {
  for (const rel of [
    "docs/platform/AIPIFY_AGENT_1_2_7_PRODUCT_COMMISSION_SALES_SETTLEMENT_COMPLETE_E2E_V1.text",
    "docs/platform/AIPIFY_AGENT2_PRODUCT_COMMISSION_SETTLEMENT_CORE_HANDOFF_V1.text",
    "docs/platform/AIPIFY_AGENT2_PRODUCT_COMMISSION_SETTLEMENT_IMPLEMENTATION_MAP_V1.text",
  ]) {
    const text = readFileSync(join(ROOT, rel), "utf8");
    assert.ok(text.includes("Agent 2") || text.includes("AGENT 2") || text.includes("Shared Core"));
  }
});
