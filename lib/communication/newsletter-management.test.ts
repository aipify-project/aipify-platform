import assert from "node:assert/strict";
import {
  advanceNewsletterLifecycle,
  buildNewsletterAudienceSnapshot,
  createNewsletterCampaignDraft,
  newsletterScheduleReadModel,
  previewNewsletterCampaign,
  selectNewsletterCrossSell,
  buildNewsletterProductCatalogCards,
} from "./newsletter-management";

const cards = buildNewsletterProductCatalogCards();
assert.ok(cards.some((c) => c.productKey === "website_kompis" && c.available));
assert.ok(cards.some((c) => c.productKey === "booking" && c.available === false));

const selection = selectNewsletterCrossSell(cards);
assert.ok(selection.some((s) => s.reason === "coming_soon" && s.buyCtaAllowed === false));

const draft = createNewsletterCampaignDraft({
  locale: "en",
  intro: "Newsletter management unit intro.",
});
assert.equal(draft.scheduleActivated, false);
assert.equal(draft.transportAllowed, false);

const approved = advanceNewsletterLifecycle(draft, "approved");
assert.equal(approved.lifecycle, "approved");
assert.equal(approved.scheduleActivated, false);

const preview = previewNewsletterCampaign(approved);
assert.equal(preview.ok, true);

const audience = buildNewsletterAudienceSnapshot({
  sampleRecipients: [
    { recipientRef: "a", addressKey: "x@example.com" },
    { recipientRef: "a", addressKey: "x@example.com" },
  ],
});
assert.equal(audience.dedupedSampleSize, 1);
assert.equal(audience.eligibleCountVerified, false);

const schedule = newsletterScheduleReadModel();
assert.equal(schedule.scheduleActivated, false);
assert.ok(schedule.nextOccurrenceKey.includes("aipify_newsletter:"));

console.log("communication/newsletter-management.test.ts: ok");
