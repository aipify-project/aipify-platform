import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const contactPage = readFileSync(join(root, "app/app/support/contact/page.tsx"), "utf8");
const historyRoute = readFileSync(join(root, "app/api/aipify/support-history/route.ts"), "utf8");

assert.match(contactPage, /redirect\(SUPPORT_CREATE_HREF\)/);
assert.doesNotMatch(contactPage, /renderAppPortalFoundationPage/);
assert.doesNotMatch(historyRoute, /requireReadyAppPortalContext/);
assert.doesNotMatch(historyRoute, /requireOrganizationViewPermission/);
assert.match(historyRoute, /get_app_portal_support_history/);
assert.match(historyRoute, /supportRpcJsonError/);

for (const locale of ["no", "sv", "da", "pl", "uk", "es"] as const) {
  const dict = JSON.parse(
    readFileSync(join(root, `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as { portalStructure: { nav?: Record<string, string> } };
  assert.ok(dict.portalStructure.nav?.supportHistory, locale);
  assert.notEqual(dict.portalStructure.nav?.supportHistory, "Support History", locale);
}

console.log("support contact/history contract pass");
