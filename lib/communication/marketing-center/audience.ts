/**
 * Marketing audience preview — consent, suppression, unsubscribe, dedupe.
 * Callers supply opaque refs; never invent Production recipient lists.
 */

import { AIPIFY_NEWSLETTER_AUDIENCE_RULES } from "@/lib/communication/aipify-newsletter";
import type {
  MarketingAudienceMember,
  MarketingAudiencePreview,
  MarketingSegmentId,
} from "./types";
import { MARKETING_CENTER_SEND_ARMED } from "./types";

export function previewMarketingAudience(
  members: readonly MarketingAudienceMember[],
  requiredSegments?: readonly MarketingSegmentId[],
): MarketingAudiencePreview {
  if (MARKETING_CENTER_SEND_ARMED !== false) {
    throw new Error("marketing_center_send_unexpectedly_armed");
  }

  let excludedUnsubscribed = 0;
  let excludedSuppressed = 0;
  let excludedNoConsent = 0;
  let excludedMerchantSellerOnly = 0;
  const seen = new Set<string>();
  let duplicatesRemoved = 0;
  const localeBreakdown: Record<string, number> = {};
  const eligible: MarketingAudienceMember[] = [];

  for (const m of members) {
    const key = `${m.recipientRef.trim()}::${m.addressKey.trim().toLowerCase()}`;
    if (!m.recipientRef.trim() || !m.addressKey.trim()) continue;
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);

    if (m.consent.unsubscribed) {
      excludedUnsubscribed += 1;
      continue;
    }
    if (m.consent.suppressed) {
      excludedSuppressed += 1;
      continue;
    }
    if (!m.consent.marketingPermission) {
      excludedNoConsent += 1;
      continue;
    }
    if (
      m.isExternalMerchantSellerOnly &&
      !AIPIFY_NEWSLETTER_AUDIENCE_RULES.includeExternalMerchantSellersByDefault
    ) {
      excludedMerchantSellerOnly += 1;
      continue;
    }
    if (
      requiredSegments &&
      requiredSegments.length > 0 &&
      !requiredSegments.some((s) => m.segments.includes(s))
    ) {
      continue;
    }

    eligible.push(m);
    const loc = m.locale.trim().toLowerCase() || "en";
    localeBreakdown[loc] = (localeBreakdown[loc] ?? 0) + 1;
  }

  return {
    inputCount: members.length,
    eligibleCount: eligible.length,
    excludedUnsubscribed,
    excludedSuppressed,
    excludedNoConsent,
    excludedMerchantSellerOnly,
    duplicatesRemoved,
    localeBreakdown,
    eligibleCountVerified: false,
  };
}

export function assertMarketingUnsubscribeHonored(
  member: MarketingAudienceMember,
  channel: "marketing" | "transactional" | "security",
): boolean {
  if (channel === "security" || channel === "transactional") {
    return true;
  }
  return !member.consent.unsubscribed && member.consent.marketingPermission && !member.consent.suppressed;
}
