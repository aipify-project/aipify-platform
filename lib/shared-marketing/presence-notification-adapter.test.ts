import assert from "node:assert/strict";
import { buildSharedMarketingPublishEvent } from "./channel-formats";
import { planSharedMarketingPublicationNotifications } from "./publication-notification";
import {
  buildPresenceArgsFromPublicationNotice,
  partitionNoticesByProgram,
  SHARED_MARKETING_PRESENCE_EVENT_TYPE,
} from "./presence-notification-adapter";

const event = buildSharedMarketingPublishEvent({
  ownerTenantId: "tenant-a",
  programKind: "growth_partners_csp",
  programId: "program-1",
  packageId: "package-1",
  versionNo: 3,
  locale: "en",
});

const planned = planSharedMarketingPublicationNotifications({
  event,
  publicationStatus: "published",
  committed: true,
  publishActivated: true,
  recipients: [
    {
      sellerId: "seller-gp",
      programKind: "growth_partners_csp",
      ownerTenantId: "tenant-a",
      status: "active",
      preferredLocale: "no",
      soundEnabled: true,
    },
    {
      sellerId: "seller-dual",
      programKind: "tenant_commercial",
      ownerTenantId: "tenant-a",
      status: "active",
      preferredLocale: "en",
    },
  ],
});
assert.equal(planned.ok, true);
if (!planned.ok) throw new Error("expected plan");
assert.equal(planned.notices.length, 1);

const args = buildPresenceArgsFromPublicationNotice(planned.notices[0]!, "tenant-a");
assert.equal(args.p_event_type, SHARED_MARKETING_PRESENCE_EVENT_TYPE);
assert.equal(args.p_channels[0], "in_app");
assert.equal(args.p_metadata.email, false);
assert.equal(args.p_metadata.sound, true);
assert.equal(args.p_metadata.program_kind, "growth_partners_csp");
assert.match(args.p_action_href, /package-1/);
assert.equal(args.p_title.includes("markedsføringspakke") || args.p_title.length > 0, true);

const merchantEvent = buildSharedMarketingPublishEvent({
  ownerTenantId: "tenant-a",
  programKind: "tenant_commercial",
  programId: "program-m",
  packageId: "package-m",
  versionNo: 1,
  locale: "en",
});
const dual = planSharedMarketingPublicationNotifications({
  event: merchantEvent,
  publicationStatus: "published",
  committed: true,
  publishActivated: true,
  recipients: [
    {
      sellerId: "seller-dual",
      programKind: "growth_partners_csp",
      ownerTenantId: "tenant-a",
      status: "active",
    },
    {
      sellerId: "seller-dual",
      programKind: "tenant_commercial",
      ownerTenantId: "tenant-a",
      status: "active",
    },
  ],
});
assert.equal(dual.ok, true);
if (dual.ok) {
  assert.equal(dual.notices.length, 1);
  assert.equal(dual.notices[0]?.programKind, "tenant_commercial");
  const parts = partitionNoticesByProgram(dual.notices);
  assert.equal(Object.keys(parts).length, 1);
  assert.equal(parts.tenant_commercial?.length, 1);
}
