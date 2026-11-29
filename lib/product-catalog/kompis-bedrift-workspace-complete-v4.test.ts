/**
 * Kompis Bedrift Workspace Complete Master V4 — local contracts.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TEAM_INVITE_DELIVERY_CONNECTED,
  prepareTeamInviteTransport,
  TEAM_INVITE_TRANSPORT_PACKET,
} from "@/lib/app-portal/team/invite-transport";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL,
} from "@/lib/website-kompis-appearance/published-snapshot";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

assert.equal(TEAM_INVITE_DELIVERY_CONNECTED, false);
assert.equal(TEAM_INVITE_TRANSPORT_PACKET.deliveryConnected, false);
assert.equal(TEAM_INVITE_TRANSPORT_PACKET.persistenceAction, "invite_employee");
assert.equal(prepareTeamInviteTransport({ email: "a@example.com", role: "viewer" }).send, false);

assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);

const schema = read(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.path);
assert.equal(
  createHash("sha256").update(schema).digest("hex"),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);

const grants = read(
  "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql",
);
assert.equal(
  createHash("sha256").update(grants).digest("hex"),
  "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
);

const teamStatusSql = read(
  "docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql",
);
assert.match(teamStatusSql, /APPLY_BLOCKED_UNTIL_OWNER_YES/);
assert.match(teamStatusSql, /organization_users/);
assert.match(teamStatusSql, /coalesce\(nullif\(ou\.status/);
assert.equal(
  createHash("sha256").update(teamStatusSql).digest("hex"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);

const meetingsActions = read("app/api/aipify/meetings/[id]/actions/route.ts");
assert.match(meetingsActions, /create_app_portal_meeting_action/);
assert.match(meetingsActions, /meetings\.manage/);
assert.match(meetingsActions, /requireReadyAppPortalContext/);

const teamPanel = read("components/app/team/TeamCenterPanel.tsx");
assert.match(teamPanel, /\/api\/app\/employees\/action/);
assert.match(teamPanel, /invite_employee/);
assert.match(teamPanel, /inviteEmailNotSent/);
assert.match(teamPanel, /setup_link/);

const docsPanel = read("components/app/document-knowledge/DocumentManagementPanel.tsx");
assert.match(docsPanel, /loadError/);
assert.match(docsPanel, /labels\.retry/);

const summary = read("lib/commercial-packages/load-bedrift-operational-summary.ts");
assert.match(summary, /documentsPending/);
assert.match(summary, /pending_review/);

const dash = read("app/app/kompis-bedrift/page.tsx");
assert.match(dash, /activityDocumentsPending/);
assert.match(dash, /documentsPending/);

const en = JSON.parse(read("locales/en/customer-app/portalStructure.json"));
assert.ok(en.portalStructure.productHubs.bedrift.activityDocumentsPending);
const no = JSON.parse(read("locales/no/customer-app/portalStructure.json"));
assert.match(no.portalStructure.productHubs.bedrift.activityDocumentsPending, /dokumenter/);

const enTeam = JSON.parse(read("locales/en/customer-app/dashboard.json")).team;
assert.ok(enTeam.invitePrepareTitle);
assert.match(enTeam.inviteEmailNotSent, /No invitation email/i);

const enDm = JSON.parse(read("locales/en/customer-app/settings.json")).documentManagement;
assert.ok(enDm.loadError);
assert.ok(enDm.retry);

console.log("kompis-bedrift-workspace-complete-v4.test.ts: ok");
