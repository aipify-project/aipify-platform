import assert from "node:assert/strict";
import {
  AIPIFY_CORE_PRODUCTION_PROJECT_REF,
  AIPIFY_CORE_STAGING_PROJECT_REF,
  MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES,
  MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES,
  MARKETING_MATERIALS_STAGING_STORAGE_OWNER_YES,
  MARKETING_MATERIALS_STAGING_WRITES_OWNER_YES,
  resolveMarketingMaterialsGateCapability,
} from "./activation-gates";
import {
  MARKETING_MATERIALS_STORAGE_ACTIVATED,
  MARKETING_MATERIALS_WRITES_ACTIVATED,
} from "./constants";

assert.equal(MARKETING_MATERIALS_WRITES_ACTIVATED, false);
assert.equal(MARKETING_MATERIALS_STORAGE_ACTIVATED, false);
assert.equal(MARKETING_MATERIALS_STAGING_WRITES_OWNER_YES, true);
assert.equal(MARKETING_MATERIALS_STAGING_STORAGE_OWNER_YES, true);
assert.equal(MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES, false);
assert.equal(MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES, false);

const staging = resolveMarketingMaterialsGateCapability(
  `https://${AIPIFY_CORE_STAGING_PROJECT_REF}.supabase.co`,
);
assert.equal(staging.stagingBound, true);
assert.equal(staging.writersActivated, true);
assert.equal(staging.storageActivated, true);
assert.equal(staging.reason, "staging_core_bound");

const production = resolveMarketingMaterialsGateCapability(
  `https://${AIPIFY_CORE_PRODUCTION_PROJECT_REF}.supabase.co`,
);
assert.equal(production.productionBound, true);
assert.equal(production.writersActivated, false);
assert.equal(production.storageActivated, false);
assert.equal(production.reason, "production_fail_closed");

const unbound = resolveMarketingMaterialsGateCapability("https://example.com");
assert.equal(unbound.writersActivated, false);
assert.equal(unbound.storageActivated, false);

console.log("marketing-materials/activation-gates.test.ts: ok");
