/**
 * Kompis Bedrift Customer Operational Complete Master V3 — local contracts.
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
import { resolveBedriftNextActions } from "@/lib/commercial-packages/bedrift-role-next-actions";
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
assert.equal(prepareTeamInviteTransport({ email: "a@example.com", role: "viewer" }).send, false);
assert.equal(prepareTeamInviteTransport({ email: "bad", role: "viewer" }).ok, false);

assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);

const schema = read(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.path);
assert.equal(
  createHash("sha256").update(schema).digest("hex"),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);

const action = read("app/api/app/team/action/route.ts");
assert.match(action, /update_organization_user_role/);
assert.match(action, /suspend_organization_user/);
assert.match(action, /requireReadyAppPortalContext/);
assert.match(action, /users\.update/);

const panel = read("components/app/team/TeamCenterPanel.tsx");
assert.match(panel, /\/api\/app\/team\/action/);
assert.match(panel, /inviteSoon/);
assert.match(panel, /loadError/);

const dash = read("app/app/kompis-bedrift/page.tsx");
assert.match(dash, /resolveBedriftNextActions/);
assert.match(dash, /nextActionsTitle/);

const admin = resolveBedriftNextActions({ userRole: "owner", bedriftAccess: "licensed" });
assert.ok(admin.some((a) => a.titleKey.includes("EmployeesAdmin")));
const staff = resolveBedriftNextActions({ userRole: "staff", bedriftAccess: "licensed" });
assert.ok(staff.some((a) => a.titleKey.includes("KnowledgeStaff")));
const unlic = resolveBedriftNextActions({ userRole: "owner", bedriftAccess: "not_licensed" });
assert.ok(unlic.some((a) => a.titleKey.includes("Subscription")));

assert.match(read("docs/platform/AIPIFY_KOMPIS_BEDRIFT_TEAM_INVITE_TRANSPORT_YES_PACKET_V3.md"), /delivery OFF/);
assert.match(
  read("docs/platform/AIPIFY_KOMPIS_BEDRIFT_STAGING_SESSION_FIXTURE_YES_PACK_V3.md"),
  /auedugihkduoaikfusqe/,
);

const en = JSON.parse(read("locales/en/customer-app/portalStructure.json"));
assert.ok(en.portalStructure.productHubs.bedrift.nextActionsTitle);
const no = JSON.parse(read("locales/no/customer-app/portalStructure.json"));
assert.match(no.portalStructure.productHubs.bedrift.nextActionsTitle, /neste/i);

console.log("kompis-bedrift-customer-operational-v3.test.ts: ok");
