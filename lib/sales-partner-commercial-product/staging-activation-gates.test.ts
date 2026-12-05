import assert from "node:assert/strict";
import {
  AIPIFY_PRODUCTION_MERCHANT_GATES_ENV,
  MERCHANT_STAGING_GATE_META,
  resolveMerchantStagingGate,
} from "./staging-activation-gates";
import {
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
} from "./recruitment-landing";
import { MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED } from "./commission-rules";
import { PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED } from "./product-commission-register";

assert.equal(RECRUITMENT_LANDING_WRITES_ACTIVATED, false);
assert.equal(RECRUITMENT_LANDING_PUBLISH_ACTIVATED, false);
assert.equal(MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED, false);
assert.equal(PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED, false);
assert.equal(
  MERCHANT_STAGING_GATE_META.PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED.envKey,
  "PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED",
);

assert.equal(
  MERCHANT_STAGING_GATE_META.RECRUITMENT_LANDING_WRITES_ACTIVATED.envKey,
  "RECRUITMENT_LANDING_WRITES_ACTIVATED",
);

const saved = { ...process.env };
try {
  process.env.AIPIFY_CORE_ENV = "production";
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "true";
  delete process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV];
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
    "production must never honor staging override alone",
  );

  process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] = "1";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    true,
    "production master + named flag enables per function",
  );

  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "false";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
    "production master without named flag stays fail-closed",
  );

  process.env.AIPIFY_CORE_ENV = "staging";
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "true";
  process.env.PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED = "true";
  process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] = "1";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    true,
  );
  assert.equal(
    resolveMerchantStagingGate("PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED", false),
    true,
    "staging master + product commission flag enables",
  );
  process.env.AIPIFY_CORE_ENV = "production";
  delete process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV];
  assert.equal(
    resolveMerchantStagingGate("PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED", false),
    false,
    "production stays fail-closed without production merchant master",
  );
  // restore staging for remaining assertions
  process.env.AIPIFY_CORE_ENV = "staging";
  process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] = "1";

  process.env.AIPIFY_STAGING_MERCHANT_GATES = "0";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
  );

  delete process.env.AIPIFY_CORE_ENV;
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
  process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] = "1";
  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "true";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
    "unset AIPIFY_CORE_ENV must not enable",
  );
} finally {
  for (const key of Object.keys(process.env)) {
    if (!(key in saved)) delete process.env[key];
  }
  Object.assign(process.env, saved);
}

console.log("staging-activation-gates.test.ts: ok");
