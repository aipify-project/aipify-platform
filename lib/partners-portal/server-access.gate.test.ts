import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(process.cwd(), "lib/partners-portal/server-access.ts"), "utf8");

assert.match(src, /GROWTH_RPC_BUDGET_MS/);
assert.match(src, /CSP_STATUS_BUDGET_MS/);
assert.match(src, /withBudget/);
assert.match(src, /get_growth_portal_access/);
assert.match(src, /publicSellerApprovedPortalAccess/);
assert.match(src, /Transient canonical-profile failure must not hide a decisive CSP status/);
assert.match(src, /fetchCspPartnerStatusForAuthUser/);
assert.match(src, /must not mark an active CSP seller unavailable/);
const profileSrc = readFileSync(join(process.cwd(), "lib/platform/public-seller-canonical-csp.ts"), "utf8");
assert.match(profileSrc, /export const loadPublicSellerCanonicalProfile = cache/);
assert.match(profileSrc, /One retry absorbs a transient Core blip/);
// Must not use a single Promise.all that waits unbounded on growth before CSP.
assert.doesNotMatch(
  src,
  /const \[growthResult, cspStatus\] = await Promise\.all\(\[\s*supabase\.rpc\("get_growth_portal_access"\)/,
);
assert.doesNotMatch(src, /PARTNERS_PORTAL_GATE_TIMEOUT_MS/);
assert.match(src, /error: "unauthorized"/);
assert.match(src, /error: "forbidden"/);
assert.doesNotMatch(src, /error: "Unauthorized"/);
assert.doesNotMatch(src, /error: "Forbidden"/);

console.log("partners-portal server-access gate contracts: ok");
