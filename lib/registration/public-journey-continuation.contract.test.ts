import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const start = readFileSync("components/marketing/kompis-web-sales/KompisWebStartPage.tsx", "utf8");
assert.match(start, /buildClientAuthCallbackRedirectUrl\("\/app"\)/);
assert.match(start, /next=\$\{encodeURIComponent\("\/app"\)\}/);
assert.match(start, /resolvePostRegistrationContinueHref\("\/app"/);
assert.match(start, /if \(data.session\)/);
assert.doesNotMatch(start, /AUTH_REDIRECT_PATHS\.login/);

const wizard = readFileSync("components/auth/RegistrationWizard.tsx", "utf8");
assert.match(wizard, /buildClientAuthCallbackRedirectUrl\("\/register\/workspace"\)/);
assert.match(wizard, /accountCreated: true/);

const join = readFileSync("app/join/sales-partner/[slug]/page.tsx", "utf8");
assert.match(join, /publicUnavailableTitle/);
assert.doesNotMatch(join, /publishBlocked/);

const referral = readFileSync("app/r/[token]/page.tsx", "utf8");
assert.match(referral, /This sales link is not available|unavailableHome/);
assert.match(referral, /merchantTitle/);

const merchantProduct = readFileSync("app/r/[token]/p/[productKey]/route.ts", "utf8");
assert.match(merchantProduct, /\/r\/\$\{encodeURIComponent\(token/);

const salesPage = readFileSync("app/app/sales-partner/sales-page/page.tsx", "utf8");
assert.match(salesPage, /shouldUseTenantCommercialOwnerSurface/);
assert.match(salesPage, /\/app\/sales-partner\/sales\?tab=products/);

console.log("public-journey-continuation.contract.test.ts: ok");
