import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  assertCicRegistryComplete,
  buildPhaseAAdapterContract,
  filterCicProviders,
  listCicProviders,
} from "./registry";
import { CIC_PROVIDER_IDS } from "./types";
import { cicPhaseADisplayStatus, cicStatusToAipifyKind } from "./status";

assertCicRegistryComplete();

const providers = listCicProviders();
assert.equal(providers.length, 15);
assert.deepEqual(
  providers.map((p) => p.id),
  [...CIC_PROVIDER_IDS],
);

for (const p of providers) {
  assert.ok(p.displayName.length > 0, p.id);
  assert.ok(p.docsUrl.startsWith("https://"), p.id);
  assert.equal(p.capabilities.verified.length, 0, `${p.id} must not claim verified caps in Phase A`);
  assert.notEqual(p.phaseAStatus, "connected", `${p.id} must not claim connected in Phase A`);
  const contract = buildPhaseAAdapterContract(p.id);
  const expected =
    p.id === "shopify" || p.id === "woocommerce" ? "supported" : "pending";
  for (const key of [
    "authorize",
    "revoke",
    "health",
    "listProducts",
    "verifyEvent",
  ] as const) {
    assert.equal(contract[key], expected, `${p.id}.${key}`);
  }
  assert.equal(
    p.capabilities.verified.length,
    0,
    `${p.id} verified capabilities remain empty until live proof`,
  );
  if (p.brand.src) {
    assert.ok(p.brand.src.startsWith("/branding/commerce-integrations/"), p.id);
    const rel = p.brand.src.replace(/^\//, "");
    assert.ok(
      existsSync(join(process.cwd(), "public", rel)),
      `missing brand file for ${p.id}: ${rel}`,
    );
  }
}

assert.equal(filterCicProviders({ category: "stores" }).length, 6);
assert.equal(filterCicProviders({ category: "payments" }).length, 6);
assert.equal(filterCicProviders({ category: "websites" }).length, 2);
assert.equal(filterCicProviders({ category: "developer" }).length, 1);
assert.equal(filterCicProviders({ category: "all" }).length, 9);
assert.equal(
  filterCicProviders({ category: "all", includeAdvancedDormant: true }).length,
  15,
);
assert.equal(filterCicProviders({ query: "shop" }).some((p) => p.id === "shopify"), true);
assert.equal(
  filterCicProviders({ query: "vipps", includeAdvancedDormant: true })[0]?.id,
  "vipps_mobilepay",
);
assert.ok(
  listCicProviders().every((p) =>
    p.launchPriority === "payment_dormant"
      ? p.launchVisibility === "advanced_dormant"
      : p.launchVisibility === "default",
  ),
);

assert.equal(cicPhaseADisplayStatus("available"), "not_connected");
assert.equal(cicStatusToAipifyKind("connected"), "completed");
assert.equal(cicStatusToAipifyKind("needs_attention"), "needs_attention");

import { assertAllProvidersHaveAdapters, listCicAdapterStatuses } from "./index";
assertAllProvidersHaveAdapters();
assert.equal(listCicAdapterStatuses().length, 15);

console.log("commerce-integration-center registry: ok");
