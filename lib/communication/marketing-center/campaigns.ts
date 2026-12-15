/**
 * Marketing campaign draft / review / pause — schedule & send stay disarmed.
 */

import { createHash } from "node:crypto";
import {
  buildNewsletterOccurrenceKey,
  nextProposedNewsletterOccurrence,
} from "@/lib/communication/aipify-newsletter";
import {
  buildNewsletterProductCatalogCards,
  selectNewsletterCrossSell,
} from "@/lib/communication/newsletter-management";
import type {
  MarketingCampaignDraft,
  MarketingCampaignKind,
  MarketingCampaignLifecycle,
  MarketingSegmentId,
} from "./types";
import { MARKETING_CENTER_SEND_ARMED } from "./types";

function campaignId(kind: MarketingCampaignKind, name: string): string {
  return createHash("sha256")
    .update(`${kind}:${name}:${Date.now()}`, "utf8")
    .digest("hex")
    .slice(0, 16);
}

export function createMarketingCampaignDraft(input: {
  kind: MarketingCampaignKind;
  name: string;
  locale: string;
  intro: string;
  segmentIds: readonly MarketingSegmentId[];
  productKeys?: readonly string[];
}): MarketingCampaignDraft {
  if (MARKETING_CENTER_SEND_ARMED !== false) {
    throw new Error("marketing_center_send_unexpectedly_armed");
  }
  const next = nextProposedNewsletterOccurrence();
  const catalog = buildNewsletterProductCatalogCards({
    bookingPurchasable: false,
    rentalPurchasable: false,
    designPackPurchasable: false,
  });
  const selection = selectNewsletterCrossSell(catalog);
  const productKeys =
    input.productKeys ??
    selection.filter((s) => s.include && s.buyCtaAllowed !== false).map((s) => s.productKey);

  // Upgrade/cross-sell may include coming_soon cards without buy CTA
  const keys =
    input.kind === "upgrade" || input.kind === "cross_sell"
      ? selection.filter((s) => s.include).map((s) => s.productKey)
      : productKeys;

  return {
    campaignId: campaignId(input.kind, input.name),
    kind: input.kind,
    name: input.name.trim() || "Untitled campaign",
    locale: input.locale,
    intro: input.intro.trim(),
    productKeys: keys,
    segmentIds: input.segmentIds,
    lifecycle: "draft",
    occurrenceKey:
      input.kind === "newsletter"
        ? next.occurrenceKey
        : `campaign:${input.kind}:${buildNewsletterOccurrenceKey({
            year: new Date().getUTCFullYear(),
            month: new Date().getUTCMonth() + 1,
            dayOfMonth: 1,
          })}`,
    attribution: {
      utmCampaign: `aipify_${input.kind}`,
      recruitTrackPath: "/r/email-salepartner",
      sellerCommissionOverwriteForbidden: true,
    },
    sendArmed: false,
    scheduleActivated: false,
  };
}

export function advanceMarketingCampaign(
  draft: MarketingCampaignDraft,
  next: Extract<
    MarketingCampaignLifecycle,
    "reviewed" | "approved" | "paused" | "cancelled"
  >,
): MarketingCampaignDraft {
  if (MARKETING_CENTER_SEND_ARMED !== false) {
    throw new Error("marketing_center_send_unexpectedly_armed");
  }
  if (next === "approved") {
    return {
      ...draft,
      lifecycle: "approved",
      sendArmed: false,
      scheduleActivated: false,
    };
  }
  return {
    ...draft,
    lifecycle: next,
    sendArmed: false,
    scheduleActivated: false,
  };
}

export function marketingCampaignDeliveryEvidence(draft: MarketingCampaignDraft): {
  accepted: null;
  delivered: null;
  failed: null;
  evidenceVerified: false;
  note: string;
} {
  return {
    accepted: null,
    delivered: null,
    failed: null,
    evidenceVerified: false,
    note:
      draft.lifecycle === "approved"
        ? "approved_awaiting_activation_yes"
        : "no_delivery_until_schedule_and_transport_yes",
  };
}
