import assert from "node:assert/strict";
import { buildAnnouncementRecipientPreview, mergeBothRecipientPreviews } from "./recipient-preview";

const sellers = buildAnnouncementRecipientPreview({
  group: "sellers",
  available: true,
  recipients: [{ id: "a" }, { id: "a" }, { id: "b" }],
});
assert.equal(sellers.uniqueCount, 2);
assert.equal(sellers.droppedDuplicates, 1);
assert.equal(sellers.massSend, false);
assert.equal(sellers.emailDeliveryAllowed, false);

const missing = buildAnnouncementRecipientPreview({
  group: "app_customers",
  available: false,
  recipients: [{ id: "x" }],
});
assert.equal(missing.uniqueCount, null);
assert.equal(missing.available, false);

const bothUnknown = mergeBothRecipientPreviews(sellers, missing);
assert.equal(bothUnknown.uniqueCount, null);
assert.equal(bothUnknown.audience, "sellers_and_app_customers");

console.log("recipient-preview.test.ts: ok");
