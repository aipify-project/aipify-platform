import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = readFileSync(fileURLToPath(new URL("./guest-reply-portal.ts", import.meta.url)), "utf8");
assert.match(src, /envFlagTrue\("SUPPORT_GUEST_REPLY_CORE_APPLIED"\)/);
assert.doesNotMatch(src, /SUPPORT_GUEST_REPLY_CORE_APPLIED = true as const/);
assert.match(
  src,
  /Production: remains false until separate Production SQL YES/,
);
assert.match(src, /p_locale: locale/);
assert.match(src, /locale && error/);
console.log("guest-reply-core-flag.test.ts: ok");
