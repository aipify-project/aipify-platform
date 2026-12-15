/**
 * Platform newsletter management — draft, audience, schedule, product cards.
 * Schedule and transport stay disarmed until separate owner YES.
 */

import {
  AIPIFY_NEWSLETTER_AUDIENCE_RULES,
  AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE,
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
  assertNewsletterNotScheduled,
  buildNewsletterOccurrenceKey,
  dedupeNewsletterRecipients,
  nextProposedNewsletterOccurrence,
  renderAipifyNewsletterDraft,
  type AipifyNewsletterLifecycle,
  type AipifyNewsletterProductCard,
} from "./aipify-newsletter";
import type { Locale } from "@/lib/i18n/config";

export const NEWSLETTER_MANAGEMENT_VERSION = "1.0.0" as const;

export type NewsletterAudienceSnapshot = {
  rules: typeof AIPIFY_NEWSLETTER_AUDIENCE_RULES;
  /** Counts are unverified without authorized recipient store read. */
  eligibleCountVerified: false;
  eligibleCount: null;
  excludedMerchantSellersByDefault: true;
  dedupedSampleSize: number;
  occurrenceKey: string;
};

export type NewsletterCampaignDraft = {
  occurrenceKey: string;
  locale: Locale;
  intro: string;
  products: AipifyNewsletterProductCard[];
  lifecycle: AipifyNewsletterLifecycle;
  scheduleActivated: false;
  transportAllowed: false;
  paused: boolean;
  unsubscribeHref: string;
  preferencesHref: string;
};

export type NewsletterCrossSellSelection = {
  productKey: string;
  include: boolean;
  reason: "upgrade" | "cross_sell" | "featured" | "coming_soon";
  buyCtaAllowed: boolean;
};

/** Canonical Product Center style cards for newsletter drafts — no fabricated prices. */
export function buildNewsletterProductCatalogCards(input?: {
  bookingPurchasable?: boolean;
  rentalPurchasable?: boolean;
  designPackPurchasable?: boolean;
}): readonly AipifyNewsletterProductCard[] {
  const bookingOk = input?.bookingPurchasable === true;
  const rentalOk = input?.rentalPurchasable === true;
  const designOk = input?.designPackPurchasable === true;

  return [
    {
      productKey: "website_kompis",
      name: "Website Kompis",
      description: "Public companion for your website visitors.",
      imageUrl: null,
      benefits: ["Answers from approved knowledge", "Installs where customers already are"],
      priceLabel: null,
      ctaHref: "https://aipify.ai/",
      highlight: true,
      available: true,
    },
    {
      productKey: "sales_partner",
      name: "Sales Partner",
      description: "Recruit and support sellers with transparent commissions.",
      imageUrl: null,
      benefits: ["Program inbox", "Training materials", "Settlement visibility"],
      priceLabel: null,
      ctaHref: "https://aipify.ai/growth-partners#apply",
      highlight: false,
      available: true,
    },
    {
      productKey: "booking",
      name: "Booking",
      description: "Appointments and reservations for your business.",
      imageUrl: null,
      benefits: ["Confirmations", "Reminders"],
      priceLabel: null,
      ctaHref: "https://app.aipify.ai/",
      highlight: false,
      available: bookingOk,
    },
    {
      productKey: "rental",
      name: "Rental",
      description: "Handover and return notices for rental operations.",
      imageUrl: null,
      benefits: ["Handover", "Return", "Maintenance"],
      priceLabel: null,
      ctaHref: "https://app.aipify.ai/",
      highlight: false,
      available: rentalOk,
    },
    {
      productKey: "design_pack",
      name: "Design Pack",
      description: "Design surfaces for Page Studio workflows.",
      imageUrl: null,
      benefits: ["Page Studio", "Brand-ready layouts"],
      priceLabel: null,
      ctaHref: "https://app.aipify.ai/",
      highlight: false,
      available: designOk,
    },
  ];
}

export function selectNewsletterCrossSell(
  cards: readonly AipifyNewsletterProductCard[],
): readonly NewsletterCrossSellSelection[] {
  return cards.map((card) => {
    const comingSoon = !card.available;
    const gated = card.productKey === "booking" || card.productKey === "rental" || card.productKey === "design_pack";
    return {
      productKey: card.productKey,
      include: card.available || card.highlight,
      reason: comingSoon ? "coming_soon" : card.highlight ? "featured" : gated ? "upgrade" : "cross_sell",
      buyCtaAllowed: card.available && !gated,
    };
  });
}

export function buildNewsletterAudienceSnapshot(input?: {
  sampleRecipients?: Array<{ recipientRef: string; addressKey: string }>;
  from?: Date;
}): NewsletterAudienceSnapshot {
  assertNewsletterNotScheduled();
  const next = nextProposedNewsletterOccurrence(input?.from);
  const sample = dedupeNewsletterRecipients(input?.sampleRecipients ?? []);
  return {
    rules: AIPIFY_NEWSLETTER_AUDIENCE_RULES,
    eligibleCountVerified: false,
    eligibleCount: null,
    excludedMerchantSellersByDefault: true,
    dedupedSampleSize: sample.length,
    occurrenceKey: next.occurrenceKey,
  };
}

export function createNewsletterCampaignDraft(input: {
  locale: Locale;
  intro: string;
  productKeys?: readonly string[];
  paused?: boolean;
}): NewsletterCampaignDraft {
  assertNewsletterNotScheduled();
  const next = nextProposedNewsletterOccurrence();
  const catalog = buildNewsletterProductCatalogCards({
    bookingPurchasable: false,
    rentalPurchasable: false,
    designPackPurchasable: false,
  });
  const selection = selectNewsletterCrossSell(catalog);
  const allowedKeys = new Set(
    (input.productKeys ?? selection.filter((s) => s.include).map((s) => s.productKey)),
  );
  const products = catalog.filter((c) => allowedKeys.has(c.productKey) && c.available);

  return {
    occurrenceKey: next.occurrenceKey,
    locale: input.locale,
    intro: input.intro.trim(),
    products,
    lifecycle: "draft",
    scheduleActivated: false,
    transportAllowed: false,
    paused: input.paused === true,
    unsubscribeHref: "https://app.aipify.ai/settings/communications",
    preferencesHref: "https://app.aipify.ai/settings/communications/preferences",
  };
}

export function advanceNewsletterLifecycle(
  draft: NewsletterCampaignDraft,
  next: Extract<
    AipifyNewsletterLifecycle,
    "reviewed" | "approved" | "paused" | "cancelled"
  >,
): NewsletterCampaignDraft {
  assertNewsletterNotScheduled();
  if (next === "paused") {
    return { ...draft, lifecycle: "paused", paused: true };
  }
  if (next === "cancelled") {
    return { ...draft, lifecycle: "cancelled", paused: true };
  }
  // approved ≠ scheduled — schedule activation requires YES
  return {
    ...draft,
    lifecycle: next,
    paused: false,
    scheduleActivated: false,
    transportAllowed: false,
  };
}

export function previewNewsletterCampaign(draft: NewsletterCampaignDraft) {
  assertNewsletterNotScheduled();
  if (AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED || AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED) {
    return { ok: false as const, reason: "unexpected_activation_gate" as const };
  }
  return renderAipifyNewsletterDraft({
    locale: draft.locale,
    intro: draft.intro,
    products: draft.products,
    unsubscribeHref: draft.unsubscribeHref,
    preferencesHref: draft.preferencesHref,
    occurrenceKey: draft.occurrenceKey,
  });
}

export function newsletterScheduleReadModel() {
  assertNewsletterNotScheduled();
  const next = nextProposedNewsletterOccurrence();
  return {
    proposed: AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE,
    scheduleActivated: false as const,
    transportAllowed: false as const,
    nextOccurrenceKey: next.occurrenceKey,
    nextDayOfMonth: next.dayOfMonth,
    note: next.note,
    emergencyPauseAvailable: true as const,
  };
}

export function buildOccurrenceKeyForDay(input: {
  year: number;
  month: number;
  dayOfMonth: 1 | 15;
}): string {
  return buildNewsletterOccurrenceKey(input);
}
