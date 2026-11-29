import assert from "node:assert/strict";
import { assertSameDirectMessagePlane, parseDirectMessagePlane } from "./direct-message-planes";

assert.equal(parseDirectMessagePlane("csp_aipify"), "csp_aipify");
assert.equal(parseDirectMessagePlane("tenant_commercial"), "tenant_commercial");
assert.equal(parseDirectMessagePlane("bogus"), null);
assert.equal(assertSameDirectMessagePlane("csp_aipify", "tenant_commercial").ok, false);
assert.equal(assertSameDirectMessagePlane("app_support", "app_support").ok, true);

console.log("direct-message-planes.test.ts: ok");
