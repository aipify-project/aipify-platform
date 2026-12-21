import assert from "node:assert/strict";
import {
  AIPIFY_NEWSLETTER_AUDIENCE_RULES,
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
  assertNewsletterNotScheduled,
  buildNewsletterOccurrenceKey,
  dedupeNewsletterRecipients,
  nextProposedNewsletterOccurrence,
  renderAipifyNewsletterDraft,
} from "./aipify-newsletter";
import { AIPIFY_EMAIL_SALEPARTNER_TRACK_URL } from "@/lib/aipify-product-attribution/email-system-footer";

assert.equal(AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED, false);
assert.equal(AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED, false);
assert.equal(AIPIFY_NEWSLETTER_AUDIENCE_RULES.includeExternalMerchantSellersByDefault, false);
assertNewsletterNotScheduled();

assert.equal(
  buildNewsletterOccurrenceKey({ year: 2026, month: 12, dayOfMonth: 1 }),
  "aipify_newsletter:2026-12-01",
);

const next = nextProposedNewsletterOccurrence(new Date("2026-11-30T12:00:00Z"));
assert.equal(next.dayOfMonth, 1);
assert.match(next.occurrenceKey, /^aipify_newsletter:/);
assert.equal(next.note, "proposed_only_not_activated");

const deduped = dedupeNewsletterRecipients([
  { recipientRef: "r1", addressKey: "Person@Example.com" },
  { recipientRef: "r1", addressKey: "person@example.com" },
  { recipientRef: "r2", addressKey: "other@example.com" },
]);
assert.equal(deduped.length, 2);

const rendered = renderAipifyNewsletterDraft({
  locale: "no",
  intro: "Hei — her er dagens Aipify-oppdatering.",
  occurrenceKey: "aipify_newsletter:2026-12-01",
  unsubscribeHref: "https://app.aipify.ai/settings/notifications",
  preferencesHref: "https://app.aipify.ai/settings/notifications",
  products: [
    {
      productKey: "demo_product",
      name: "Demo produkt",
      description: "Beskrivelse",
      imageUrl: null,
      benefits: ["A", "B"],
      priceLabel: "99 NOK",
      ctaHref: "https://app.aipify.ai/app/products",
      highlight: true,
      available: true,
    },
    {
      productKey: "hidden",
      name: "Hidden",
      description: "x",
      imageUrl: null,
      benefits: [],
      priceLabel: null,
      ctaHref: "https://app.aipify.ai/app/products",
      highlight: false,
      available: false,
    },
  ],
});
assert.equal(rendered.ok, true);
if (rendered.ok) {
  assert.equal(rendered.draft.lifecycle, "draft");
  assert.equal(rendered.draft.transportAllowed, false);
  assert.equal(rendered.draft.products.length, 1);
  assert.match(rendered.html, /Demo produkt/);
  assert.doesNotMatch(rendered.html, /Hidden/);
  assert.match(rendered.html, /Product of Aipify/);
  assert.match(rendered.html, new RegExp(AIPIFY_EMAIL_SALEPARTNER_TRACK_URL.replace(/\//g, "\\/")));
  assert.match(rendered.html, /Bli en Aipify Sales Partner/);
}

const empty = renderAipifyNewsletterDraft({
  locale: "en",
  intro: "   ",
  occurrenceKey: "x",
  unsubscribeHref: "https://app.aipify.ai/settings/notifications",
  preferencesHref: "https://app.aipify.ai/settings/notifications",
  products: [],
});
assert.equal(empty.ok, false);

const missingLocale = renderAipifyNewsletterDraft({
  locale: "pt-BR",
  intro: "Aipify update",
  occurrenceKey: "x",
  unsubscribeHref: "https://app.aipify.ai/settings/notifications",
  preferencesHref: "https://app.aipify.ai/settings/notifications",
  products: [],
});
assert.equal(missingLocale.ok, false);
if (!missingLocale.ok) {
  assert.equal(missingLocale.reason, "missing_locale_copy");
}

console.log("aipify-newsletter.test.ts: ok");
