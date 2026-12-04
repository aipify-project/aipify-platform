import assert from "node:assert/strict";
import { buildSharedMarketingPublishEvent, SHARED_MARKETING_PUBLISH_ACTIVATED } from "./channel-formats";
import {
  deliverSharedMarketingPublicationNotices,
  summarizePublicationDeliveryByProgram,
} from "./publication-notice-delivery";

async function main() {
  assert.equal(SHARED_MARKETING_PUBLISH_ACTIVATED, false);

  const event = buildSharedMarketingPublishEvent({
    packageId: "pkg-1",
    versionNo: 3,
    programId: "program-1",
    programKind: "tenant_commercial",
    ownerTenantId: "tenant-1",
    locale: "en",
  });

  const closed = await deliverSharedMarketingPublicationNotices({
    event,
    publicationStatus: "published",
    committed: true,
    recipients: [
      {
        sellerId: "seller-1",
        programKind: "tenant_commercial",
        ownerTenantId: "tenant-1",
        status: "active",
        preferredLocale: "no",
        soundEnabled: true,
      },
    ],
    resolveTenantIdForSeller: () => "customer-1",
    recorder: async () => {
      throw new Error("must not write while publish is off");
    },
  });
  assert.equal(closed.ok, false);
  if (!closed.ok) assert.equal(closed.reason, "publish_not_activated");

  const forced = await deliverSharedMarketingPublicationNotices({
    event,
    publicationStatus: "published",
    committed: true,
    publishActivated: true,
    recipients: [
      {
        sellerId: "seller-1",
        programKind: "tenant_commercial",
        ownerTenantId: "tenant-1",
        status: "active",
        preferredLocale: "sv",
        soundEnabled: false,
      },
      {
        sellerId: "seller-2",
        programKind: "growth_partners_csp",
        ownerTenantId: "tenant-1",
        status: "active",
      },
      {
        sellerId: "seller-3",
        programKind: "tenant_commercial",
        ownerTenantId: "tenant-1",
        status: "suspended",
      },
    ],
    resolveTenantIdForSeller: (sellerId) => (sellerId === "seller-1" ? "customer-1" : null),
    recorder: async () => ({ id: "n1" }),
  });
  assert.equal(forced.ok, true);
  if (forced.ok) {
    assert.equal(forced.notices.length, 1);
    assert.equal(forced.presenceArgs.length, 1);
    assert.equal(forced.written, 1);
    assert.equal(forced.presenceArgs[0]?.p_metadata.email, false);
    assert.equal(forced.presenceArgs[0]?.p_action_href.includes("package="), true);
    assert.deepEqual(summarizePublicationDeliveryByProgram(forced.notices), {
      tenant_commercial: 1,
    });
  }

  const draft = await deliverSharedMarketingPublicationNotices({
    event,
    publicationStatus: "draft",
    committed: true,
    publishActivated: true,
    recipients: [],
    resolveTenantIdForSeller: () => "customer-1",
  });
  assert.equal(draft.ok, false);
  if (!draft.ok) assert.equal(draft.reason, "draft_not_visible");

  console.log("publication-notice-delivery.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
