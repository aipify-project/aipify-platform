import assert from "node:assert/strict";
import { buildSharedMarketingPublishEvent } from "./channel-formats";
import {
  planSharedMarketingPublicationNotifications,
  resolveSellerNoticeLocale,
} from "./publication-notification";

const event = buildSharedMarketingPublishEvent({
  ownerTenantId: "tenant-a",
  programKind: "growth_partners_csp",
  programId: "program-1",
  packageId: "package-1",
  versionNo: 2,
  locale: "no",
});

const seller = {
  sellerId: "seller-1",
  programKind: "growth_partners_csp" as const,
  ownerTenantId: "tenant-a",
  status: "active",
  preferredLocale: "nb-NO",
  soundEnabled: false,
};

assert.equal(resolveSellerNoticeLocale({ ...seller, preferredLocale: null, organizationDefaultLanguage: "sv" }), "sv");
assert.equal(resolveSellerNoticeLocale({ ...seller, preferredLocale: null, organizationDefaultLanguage: null }), "en");

const closed = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "published",
  committed: true,
  recipients: [seller],
  publishActivated: false,
});
assert.equal(closed.ok, false);

const draft = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "draft",
  committed: true,
  recipients: [seller],
  publishActivated: true,
});
assert.deepEqual(draft, { ok: false, reason: "draft_not_visible" });

const withdrawn = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "withdrawn",
  committed: true,
  recipients: [seller],
  publishActivated: true,
});
assert.deepEqual(withdrawn, { ok: false, reason: "withdraw_not_in_contract" });

const planned = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "published",
  committed: true,
  recipients: [
    seller,
    { ...seller, sellerId: "seller-2", status: "suspended" },
    { ...seller, sellerId: "seller-3", programKind: "tenant_commercial" },
    { ...seller, sellerId: "seller-4", ownerTenantId: "tenant-b" },
  ],
  publishActivated: true,
});
assert.equal(planned.ok, true);
if (planned.ok) {
  assert.equal(planned.notices.length, 1);
  assert.equal(planned.notices[0]?.locale, "no");
  assert.equal(planned.notices[0]?.email, false);
  assert.equal(planned.notices[0]?.sound, false);
  assert.equal(planned.notices[0]?.unread, true);
  assert.match(planned.notices[0]?.deepLinkPath ?? "", /package-1/);
}

const replay = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "published",
  committed: true,
  recipients: [seller],
  alreadyDeliveredKeys: [`${event.dedupeKey}:seller-1`],
  publishActivated: true,
});
assert.equal(replay.ok, true);
if (replay.ok) assert.equal(replay.notices.length, 0);
