import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  audienceForBroadcastGroup,
  resolveBroadcastRecipientGroup,
} from "./broadcast-recipient-groups";

assert.equal(audienceForBroadcastGroup("sellers"), "growth_partners");
assert.equal(audienceForBroadcastGroup("app_customers"), "all_customers");
assert.equal(audienceForBroadcastGroup("both"), null);

assert.equal(resolveBroadcastRecipientGroup("sellers").available, true);
assert.equal(resolveBroadcastRecipientGroup("app_customers").available, true);
assert.equal(resolveBroadcastRecipientGroup("both").available, false);
assert.equal(resolveBroadcastRecipientGroup("sellers").emailDeliveryAllowed, false);

const panel = readFileSync(
  join(process.cwd(), "components/platform/global-announcements/GlobalAnnouncementCenterPanel.tsx"),
  "utf8",
);
assert.match(panel, /loadError/);
assert.match(panel, /accessDeniedTitle/);
assert.match(panel, /notProvisionedTitle/);
assert.match(panel, /broadcastGroups/);
assert.doesNotMatch(panel, /if \(!center\) \{\s*return <p[^>]*>\{labels\.loading\}/);

const overview = readFileSync(
  join(process.cwd(), "app/api/global-announcements/overview/route.ts"),
  "utf8",
);
assert.match(overview, /guardPrivilegedPlatformApi/);
assert.match(overview, /not_provisioned/);

const actions = readFileSync(
  join(process.cwd(), "app/api/global-announcements/actions/route.ts"),
  "utf8",
);
assert.match(actions, /guardPrivilegedPlatformApi/);
assert.match(actions, /external_delivery_disabled/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const marketing = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/platform.json`), "utf8"),
  ) as {
    globalAnnouncements?: {
      retry?: string;
      accessDeniedTitle?: string;
      broadcastGroups?: { sellers?: string; bothUnavailable?: string };
    };
  };
  assert.ok(marketing.globalAnnouncements?.retry, `${locale} retry`);
  assert.ok(marketing.globalAnnouncements?.accessDeniedTitle, `${locale} accessDeniedTitle`);
  assert.ok(marketing.globalAnnouncements?.broadcastGroups?.sellers, `${locale} sellers`);
}

console.log("broadcast-recipient-groups.test.ts: ok");
