/**
 * Bedrift Operational V2 follow-up — meetings access parity + team fail-closed.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const meetings = read("app/api/aipify/meetings/route.ts");
assert.match(meetings, /requireReadyAppPortalContext/);
assert.match(meetings, /requireOrganizationViewPermission/);
assert.match(meetings, /meetings\.view/);
assert.match(meetings, /meetings\.manage/);
assert.match(meetings, /appPortalRpcErrorResponse/);

const team = read("components/app/team/TeamCenterPanel.tsx");
assert.match(team, /loadError/);
assert.match(team, /unavailable/);
assert.match(team, /setLoadError\(true\)/);
assert.match(team, /!data\?\.has_customer/);

const en = JSON.parse(read("locales/en/customer-app/dashboard.json"));
assert.ok(en.team.loadError);
assert.ok(en.team.retry);
assert.ok(en.team.unavailable);

console.log("kompis-bedrift-operational-v2-followup.test.ts: ok");
