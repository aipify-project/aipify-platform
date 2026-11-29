import assert from "node:assert/strict";
import { validateExtraWebsiteUrl } from "./extra-site-url";

assert.equal(validateExtraWebsiteUrl("", [], []).reason, "empty");
assert.equal(validateExtraWebsiteUrl("not a host", [], []).reason, "invalid");
assert.equal(validateExtraWebsiteUrl("https://www.example.com", ["example.com"], []).reason, "duplicate");
assert.equal(validateExtraWebsiteUrl("example.com", [], ["https://example.com", "example.com"]).reason, "duplicate");
assert.deepEqual(validateExtraWebsiteUrl("https://www.shop.example", [], []), {
  ok: true,
  hostname: "shop.example",
});

console.log("extra-site-url.test.ts: OK");
