import assert from "node:assert/strict";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV,
  getShopifyPlatformAppEnv,
  resolveCicLiveOAuthVaultActivated,
} from "./live-oauth-vault-gate";

const prev = {
  core: process.env.AIPIFY_CORE_ENV,
  flag: process.env[CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV],
  id: process.env.AIPIFY_SHOPIFY_APP_CLIENT_ID,
  secret: process.env.AIPIFY_SHOPIFY_APP_CLIENT_SECRET,
};

function restore() {
  for (const [k, v] of Object.entries({
    AIPIFY_CORE_ENV: prev.core,
    [CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV]: prev.flag,
    AIPIFY_SHOPIFY_APP_CLIENT_ID: prev.id,
    AIPIFY_SHOPIFY_APP_CLIENT_SECRET: prev.secret,
  })) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

try {
  process.env.AIPIFY_CORE_ENV = "production";
  process.env[CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV] = "true";
  assert.equal(resolveCicLiveOAuthVaultActivated(false), true);

  process.env[CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV] = "false";
  assert.equal(resolveCicLiveOAuthVaultActivated(false), false);

  process.env.AIPIFY_CORE_ENV = "staging";
  process.env[CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV] = "true";
  assert.equal(resolveCicLiveOAuthVaultActivated(false), false);

  delete process.env.AIPIFY_SHOPIFY_APP_CLIENT_ID;
  delete process.env.AIPIFY_SHOPIFY_APP_CLIENT_SECRET;
  assert.equal(getShopifyPlatformAppEnv(), null);

  process.env.AIPIFY_SHOPIFY_APP_CLIENT_ID = "cid";
  process.env.AIPIFY_SHOPIFY_APP_CLIENT_SECRET = "csec";
  const env = getShopifyPlatformAppEnv();
  assert.ok(env);
  assert.equal(env!.clientId, "cid");
  assert.equal(env!.clientSecret, "csec");
} finally {
  restore();
}

console.log("live-oauth-vault-gate.test.ts: ok");
