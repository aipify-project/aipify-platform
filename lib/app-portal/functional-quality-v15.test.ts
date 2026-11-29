import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

const setup = read("components/app/app-portal/AppPortalIntegrationSetupPanel.tsx");
assert.doesNotMatch(setup, /kcLinks\.faqHref/);
assert.doesNotMatch(setup, /kcLinks\.faq\}/);
assert.match(setup, /kcLinks\.setupGuideHref/);

const hub = read("components/app/app-portal/AppPortalIntegrationsHubPanel.tsx");
assert.match(hub, /FAQ block removed from hub/);
assert.doesNotMatch(hub, /faqLabels\[/);

const nav = read("lib/app-portal/nav-config.ts");
assert.match(nav, /Kundeforhold \(accountProfile\) lives only in the sidebar footer/);
assert.match(nav, /id: "supportTickets"/);
const admin = nav.slice(nav.indexOf("export const ADMINISTRATION_NAV"), nav.indexOf("ACCOUNT_PROFILE_NAV_ITEM"));
assert.match(admin, /supportTickets/);
assert.doesNotMatch(admin, /accountProfile/);

const tickets = read("lib/app-workspace-dashboard/ticket-summary.ts");
assert.match(tickets, /slice\(0, 3\)/);
assert.match(tickets, /listHref: SUPPORT_REQUESTS_HREF/);

console.log("functional-quality-v15.test.ts: ok");
