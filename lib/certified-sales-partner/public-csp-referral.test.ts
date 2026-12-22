import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isCspPublicSellingStatus } from "./public-csp-referral-status";

assert.equal(isCspPublicSellingStatus("certified"), true);
assert.equal(isCspPublicSellingStatus("active"), true);
assert.equal(isCspPublicSellingStatus("suspended"), false);
assert.equal(isCspPublicSellingStatus("applied"), false);
assert.equal(isCspPublicSellingStatus("approved"), false);

const page = readFileSync("app/r/[token]/page.tsx", "utf8");
assert.match(page, /resolvePublicCspReferral/);
assert.match(page, /resolvedCsp.storedProductKey/);
assert.match(page, /resolvedCsp.productKeys/);
assert.match(page, /if \(cards.length === 0\)/);
assert.ok(page.indexOf("if (cards.length === 0)") < page.indexOf("cookieStore.set(CSP_SESSION_COOKIE"));

const productRoute = readFileSync("app/p/[partnerSlug]/[productSlug]/route.ts", "utf8");
assert.match(productRoute, /resolvePublicCspReferral/);
assert.match(productRoute, /resolvePublicCspProductKey/);
assert.match(productRoute, /storedChannel/);
assert.doesNotMatch(productRoute, /cspRedirect.searchParams.set\("csp_channel", channel\)/);
assert.match(page, /channel: resolvedCsp.channel/);
assert.doesNotMatch(
  page.slice(page.indexOf("const resolvedCsp = await resolvePublicCspReferral")),
  /query.channel \?\? "referral_link"/,
);

console.log("public-csp-referral.test.ts: ok");
