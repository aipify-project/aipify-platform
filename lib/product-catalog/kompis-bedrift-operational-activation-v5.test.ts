/**
 * Kompis Bedrift Operational Activation Master V5 — local contracts.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TEAM_INVITE_DELIVERY_CONNECTED,
  prepareTeamInviteTransport,
} from "@/lib/app-portal/team/invite-transport";
import {
  BEDRIFT_SYSTEM_EMAIL_DELIVERY_CONNECTED,
  BEDRIFT_SYSTEM_EMAIL_CONTRACT,
  prepareBedriftSystemEmail,
} from "@/lib/app-portal/team/bedrift-system-email";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL,
} from "@/lib/website-kompis-appearance/published-snapshot";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const sha = (rel: string) => createHash("sha256").update(read(rel)).digest("hex");

assert.equal(TEAM_INVITE_DELIVERY_CONNECTED, false);
assert.equal(BEDRIFT_SYSTEM_EMAIL_DELIVERY_CONNECTED, false);
assert.equal(BEDRIFT_SYSTEM_EMAIL_CONTRACT.deliveryConnected, false);
assert.equal(prepareBedriftSystemEmail("employee_invitation").send, false);
assert.equal(prepareTeamInviteTransport({ email: "a@example.com", role: "viewer" }).send, false);

assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);

assert.equal(
  sha(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.path),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);
assert.equal(
  sha(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.grantsPath),
  "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
);
assert.equal(
  sha("docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);
assert.equal(
  sha("docs/platform/sql-candidates/restore_organization_user_v1.sql"),
  "ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91",
);

const teamAction = read("app/api/app/team/action/route.ts");
assert.match(teamAction, /restore_organization_user/);
assert.match(teamAction, /suspend_organization_user/);

const panel = read("components/app/team/TeamCenterPanel.tsx");
assert.match(panel, /cancel_invitation/);
assert.match(panel, /inviteAlreadyPending/);
assert.match(panel, /section=invitations/);
assert.match(panel, /action: "restore"/);

const meetingDetail = read("components/app/app-portal/MeetingDetailPanel.tsx");
assert.match(meetingDetail, /status: "cancelled"/);

assert.match(
  read("docs/platform/AIPIFY_KOMPIS_BEDRIFT_OPERATIONAL_ACTIVATION_MASTER_V5_YES_PACK.md"),
  /0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857/,
);
assert.match(
  read("docs/platform/AIPIFY_KOMPIS_BEDRIFT_OPERATIONAL_ACTIVATION_MASTER_V5_YES_PACK.md"),
  /ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91/,
);

const en = JSON.parse(read("locales/en/customer-app/dashboard.json")).team;
assert.ok(en.cancelInvite);
assert.ok(en.restoreBlocked);

console.log("kompis-bedrift-operational-activation-v5.test.ts: ok");
