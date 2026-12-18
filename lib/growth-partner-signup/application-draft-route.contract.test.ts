import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

test("app-host seller draft route can proxy to the marketing store", () => {
  const route = readFileSync(
    join(process.cwd(), "app/api/marketing/growth-partner-apply-draft/route.ts"),
    "utf8",
  );
  assert.match(route, /shouldProxySellerApplyDraftToMarketing/);
  assert.match(route, /proxySellerApplyDraftToMarketing/);
  assert.doesNotMatch(route, /password/);
});
