import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  announcementDeliveryIdempotencyKey,
  audienceForBroadcastGroup,
  dedupeBroadcastRecipientIdentities,
  resolveBroadcastRecipientGroup,
} from "./broadcast-recipient-groups";

assert.equal(audienceForBroadcastGroup("sellers"), "growth_partners");
assert.equal(audienceForBroadcastGroup("app_customers"), "all_customers");
assert.equal(audienceForBroadcastGroup("both"), "sellers_and_app_customers");

assert.equal(resolveBroadcastRecipientGroup("sellers").available, true);
assert.equal(resolveBroadcastRecipientGroup("app_customers").available, true);
assert.equal(resolveBroadcastRecipientGroup("both").available, true);
assert.equal(resolveBroadcastRecipientGroup("both").audience, "sellers_and_app_customers");
assert.equal(resolveBroadcastRecipientGroup("sellers").emailDeliveryAllowed, false);

const deduped = dedupeBroadcastRecipientIdentities([
  { id: "u1", email: "a@example.com" },
  { id: "u1", email: "a@example.com" },
  { id: null, email: "B@example.com" },
  { id: "", email: "b@example.com" },
]);
assert.equal(deduped.uniqueCount, 2);
assert.equal(deduped.droppedDuplicates, 2);
assert.equal(
  announcementDeliveryIdempotencyKey("ann-1", "id:u1", "portal"),
  "gacc:ann-1:portal:id:u1",
);

const panel = readFileSync(
  join(process.cwd(), "components/platform/global-announcements/GlobalAnnouncementCenterPanel.tsx"),
  "utf8",
);
assert.match(panel, /loadError/);
assert.match(panel, /accessDeniedTitle/);
assert.match(panel, /notProvisionedTitle/);
assert.match(panel, /broadcastGroups/);
assert.match(panel, /bothSingleAudience/);
assert.match(panel, /publishConfirmDetail/);
assert.match(panel, /actionError/);
assert.match(panel, /deliveryRateUnavailable/);
assert.match(panel, /recipientPreviewLabel/);
assert.match(panel, /recipient-preview/);
assert.match(panel, /audience: mappedAudience,/);
assert.doesNotMatch(panel, /labels\.form\.audience/, "free audience select removed from create form");
assert.doesNotMatch(panel, /mappedAudience \?\? form\.audience/);
assert.doesNotMatch(panel, /window\.confirm\(labels\.confirmPublish\)/);
assert.doesNotMatch(panel, /\$\{overview\.delivery_success_rate\}%/);
// `both` shows single-audience note, not the unavailable copy under the mapped line
assert.match(panel, /broadcastGroup === "both"[\s\S]{0,200}bothSingleAudience/);
assert.doesNotMatch(panel, /broadcastGroup === "both"[\s\S]{0,200}bothUnavailable/);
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
      audiences?: Record<string, string>;
      broadcastGroups?: { sellers?: string; bothUnavailable?: string; bothSingleAudience?: string };
      publishConfirmDetail?: string;
      deliveryRateUnavailable?: string;
      actionError?: string;
      recipientPreviewLabel?: string;
      recipientPreviewUnavailable?: string;
      deliveryStateLabel?: string;
    };
  };
  assert.ok(marketing.globalAnnouncements?.retry, `${locale} retry`);
  assert.ok(marketing.globalAnnouncements?.accessDeniedTitle, `${locale} accessDeniedTitle`);
  assert.ok(marketing.globalAnnouncements?.broadcastGroups?.sellers, `${locale} sellers`);
  assert.ok(marketing.globalAnnouncements?.broadcastGroups?.bothSingleAudience, `${locale} bothSingleAudience`);
  assert.ok(marketing.globalAnnouncements?.publishConfirmDetail?.includes("{audience}"), `${locale} publishConfirmDetail`);
  assert.ok(marketing.globalAnnouncements?.deliveryRateUnavailable, `${locale} deliveryRateUnavailable`);
  assert.ok(marketing.globalAnnouncements?.actionError, `${locale} actionError`);
  assert.ok(marketing.globalAnnouncements?.recipientPreviewLabel, `${locale} recipientPreviewLabel`);
  assert.ok(marketing.globalAnnouncements?.recipientPreviewUnavailable, `${locale} recipientPreviewUnavailable`);
  assert.ok(marketing.globalAnnouncements?.deliveryStateLabel, `${locale} deliveryStateLabel`);
  assert.ok(
    marketing.globalAnnouncements?.audiences?.sellers_and_app_customers,
    `${locale} sellers_and_app_customers audience label`,
  );
}

console.log("broadcast-recipient-groups.test.ts: ok");
