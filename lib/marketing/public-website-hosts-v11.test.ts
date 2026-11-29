import assert from "node:assert/strict";
import {
  CUSTOMER_APP_RELEASE_TARGET_V11,
  PUBLIC_MARKETING_RELEASE_TARGET_V11,
  PUBLIC_TO_APP_HANDOFF_V11,
  PUBLIC_WEBSITE_HOSTS_V11,
  hostRecordV11,
  releaseTargetForPublicMarketingChange,
} from "./public-website-hosts-v11";

assert.equal(PUBLIC_WEBSITE_HOSTS_V11.length, 4);
assert.equal(hostRecordV11("aipify.ai")?.role, "public_marketing");
assert.equal(hostRecordV11("www.aipify.ai")?.canonicalBase, "https://aipify.ai");
assert.equal(hostRecordV11("app.aipify.ai")?.role, "customer_app");
assert.equal(hostRecordV11("super.aipify.ai")?.role, "super_admin");

assert.equal(releaseTargetForPublicMarketingChange().vercelProject, "aipify-platform-iz5z");
assert.deepEqual([...PUBLIC_MARKETING_RELEASE_TARGET_V11.hosts], ["aipify.ai", "www.aipify.ai"]);
assert.deepEqual([...CUSTOMER_APP_RELEASE_TARGET_V11.hosts], ["app.aipify.ai"]);

assert.equal(PUBLIC_TO_APP_HANDOFF_V11.fromPath, "/app");
assert.equal(PUBLIC_TO_APP_HANDOFF_V11.toHost, "app.aipify.ai");
assert.equal(PUBLIC_TO_APP_HANDOFF_V11.statusObserved, 307);

console.log("public-website-hosts-v11.test.ts: ok");
