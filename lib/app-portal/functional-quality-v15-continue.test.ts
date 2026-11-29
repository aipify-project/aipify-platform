import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}
function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}

assert.equal(
  sha256("docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql"),
  "b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999",
);

const panel = read("components/app/team/TeamCenterPanel.tsx");
assert.match(panel, /body\.action === "restore" && res\.status === 503/);

const appearance = read("components/app/website-kompis/WebsiteKompisAppearanceEditor.tsx");
assert.match(appearance, /disabled=\{pending \|\| !writerLive \|\| !publishLive\}/);
assert.match(appearance, /disabled=\{pending\}\s*\n\s*onClick=\{reload\}/);

const aliases = read("lib/app/route-aliases.ts");
assert.match(aliases, /"\/app\/support": "\/app\/support\/requests"/);

const supportPage = read("app/app/support/page.tsx");
assert.match(supportPage, /FOUNDATION_NAV_BINDINGS\.supportTickets/);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const portal = read(`locales/${loc}/customer-app/portalStructure.json`);
  assert.doesNotMatch(portal, /\/app\/support\/knowledge\/aipify\/integration-setup/);
  assert.match(portal, /"setupGuideHref": "\/app\/support\/knowledge"/);
  const dash = read(`locales/${loc}/customer-app/dashboard.json`);
  assert.match(dash, /"restoreBlocked"/);
  assert.doesNotMatch(dash, /until Core restore is applied/);
}

const preflight = read("lib/app-portal/team/bedrift-staging-activation-preflight.ts");
assert.match(preflight, /BEDRIFT_STAGING_INSPECT_V15_POST_APPLY/);
assert.match(preflight, /YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4/);

console.log("functional-quality-v15-continue.test.ts: ok");
