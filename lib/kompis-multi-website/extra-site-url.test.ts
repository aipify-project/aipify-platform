import assert from "node:assert/strict";
import { validateExtraWebsiteUrl } from "./extra-site-url";

function reasonOf(raw: string, existing: string[] = [], siblings: string[] = []) {
  const result = validateExtraWebsiteUrl(raw, existing, siblings);
  return result.ok ? null : result.reason;
}

assert.equal(reasonOf(""), "empty");
assert.equal(reasonOf("not a host"), "invalid");
assert.equal(reasonOf("https://www.example.com", ["example.com"]), "duplicate");
assert.equal(reasonOf("example.com", [], ["https://example.com", "example.com"]), "duplicate");
assert.deepEqual(validateExtraWebsiteUrl("https://www.shop.example", [], []), {
  ok: true,
  hostname: "shop.example",
});

console.log("extra-site-url.test.ts: OK");
