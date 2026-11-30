import assert from "node:assert/strict";
import {
  MERCHANT_STAGING_GATE_META,
  resolveMerchantStagingGate,
} from "./staging-activation-gates";
import {
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
} from "./recruitment-landing";
import { MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED } from "./commission-rules";

assert.equal(RECRUITMENT_LANDING_WRITES_ACTIVATED, false);
assert.equal(RECRUITMENT_LANDING_PUBLISH_ACTIVATED, false);
assert.equal(MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED, false);

assert.equal(
  MERCHANT_STAGING_GATE_META.RECRUITMENT_LANDING_WRITES_ACTIVATED.envKey,
  "RECRUITMENT_LANDING_WRITES_ACTIVATED",
);
assert.equal(
  MERCHANT_STAGING_GATE_META.RECRUITMENT_LANDING_PUBLISH_ACTIVATED.yesToken,
  "YES_V5_STAGING_Y5_RECRUITMENT_PUBLISH_FLAG",
);
assert.equal(
  MERCHANT_STAGING_GATE_META.MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED.yesToken,
  "YES_V5_STAGING_Y6_COMMISSION_RULE_FLAG",
);

const saved = { ...process.env };
try {
  process.env.AIPIFY_CORE_ENV = "production";
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "true";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
    "production must never honor staging override",
  );

  process.env.AIPIFY_CORE_ENV = "staging";
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
  process.env.RECRUITMENT_LANDING_WRITES_ACTIVATED = "true";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    true,
  );

  process.env.AIPIFY_STAGING_MERCHANT_GATES = "0";
  assert.equal(
    resolveMerchantStagingGate("RECRUITMENT_LANDING_WRITES_ACTIVATED", false),
    false,
  );

  delete process.env.AIPIFY_CORE_ENV;
  process.env.AIPIFY_STAGING_MERCHANT_GATES = "1";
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
