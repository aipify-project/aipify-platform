/**
 * Kompis Bedrift Enterprise Operational Master V2 — local contract fixtures.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL,
} from "@/lib/website-kompis-appearance/published-snapshot";
import { WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE } from "@/lib/website-kompis-appearance/activation-gate";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.applyBlockedUntilOwnerYes, true);

const comms = read("components/app/app-portal/CommunicationsPanel.tsx");
assert.match(comms, /if \(body\.communication\?\.id && !embedded\)/);
assert.match(comms, /loadError/);
assert.match(comms, /\/api\/aipify\/communications/);

const meetings = read("components/app/app-portal/MeetingsPanel.tsx");
assert.match(meetings, /if \(body\.meeting\?\.id && !embedded\)/);
assert.match(meetings, /loadError/);
assert.match(meetings, /\/api\/aipify\/meetings/);

const packet = read("docs/platform/AIPIFY_APPEARANCE_PUBLISHED_SNAPSHOT_YES_PACKET_V2.md");
assert.match(packet, /9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a/);
assert.match(packet, /2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0/);

const dash = read("app/app/kompis-bedrift/page.tsx");
assert.match(dash, /loadBedriftOperationalSummary/);
assert.match(dash, /activityNote/);

const knowledge = read("app/app/kompis-bedrift/knowledge/page.tsx");
assert.match(knowledge, /EmployeeKnowledgeAdminPanel/);
assert.match(knowledge, /loadBedriftOperationalSummary/);

const summary = read("lib/commercial-packages/load-bedrift-operational-summary.ts");
assert.match(summary, /get_customer_employee_knowledge_center/);
assert.match(summary, /list_app_portal_communications/);
assert.match(summary, /list_app_portal_meetings/);
assert.match(summary, /getDocumentManagementCenter/);

const en = JSON.parse(read("locales/en/customer-app/portalStructure.json"));
assert.ok(en.portalStructure.productHubs.bedrift.activityDocuments);
assert.ok(en.portalStructure.productHubs.bedrift.activityMeetings);
const no = JSON.parse(read("locales/no/customer-app/portalStructure.json"));
assert.match(no.portalStructure.productHubs.bedrift.activityDocuments, /dokumenter/);

console.log("kompis-bedrift-enterprise-operational-v2.test.ts: ok");
