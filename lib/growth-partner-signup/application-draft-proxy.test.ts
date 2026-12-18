import assert from "node:assert/strict";
import test from "node:test";
import { shouldProxySellerApplyDraftToMarketing } from "./application-draft-proxy";

test("app host proxies seller drafts when Production Redis credentials are missing", () => {
  assert.equal(
    shouldProxySellerApplyDraftToMarketing("app.aipify.ai", {
      NODE_ENV: "production",
    }),
    true,
  );
});

test("marketing host keeps the local draft store", () => {
  assert.equal(
    shouldProxySellerApplyDraftToMarketing("aipify.ai", {
      NODE_ENV: "production",
    }),
    false,
  );
});

test("app host uses the local store when Redis credentials exist", () => {
  assert.equal(
    shouldProxySellerApplyDraftToMarketing("app.aipify.ai", {
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "token-value-ok",
    }),
    false,
  );
});
