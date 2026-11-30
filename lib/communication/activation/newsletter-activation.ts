/**
 * Newsletter activation gates (V22).
 * Audience/template/schedule remain OFF until exact owner YES after verification.
 */

import {
  AIPIFY_NEWSLETTER_AUDIENCE_RULES,
  AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE,
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
  dedupeNewsletterRecipients,
} from "@/lib/communication/aipify-newsletter";

export type NewsletterActivationReadiness = {
  scheduleActivated: false | true;
  transportAllowed: false | true;
  audience: typeof AIPIFY_NEWSLETTER_AUDIENCE_RULES;
  proposedSchedule: typeof AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE;
  readyToActivate: false;
  blockers: string[];
};

export function getNewsletterActivationReadiness(): NewsletterActivationReadiness {
  const blockers: string[] = [];
  if (!AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) blockers.push("newsletter_transport_off");
  if (!AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED) blockers.push("newsletter_schedule_off");
  blockers.push("requires_owner_yes_after_bounded_email_verification");

  return {
    scheduleActivated: AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
    transportAllowed: AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
    audience: AIPIFY_NEWSLETTER_AUDIENCE_RULES,
    proposedSchedule: AIPIFY_NEWSLETTER_PROPOSED_SCHEDULE,
    readyToActivate: false,
    blockers,
  };
}

/**
 * Audience eligibility sketch — metadata only.
 * Does not query Production. Callers supply already-filtered opaque refs.
 */
export function filterNewsletterAudienceCandidates(
  rows: Array<{
    recipientRef: string;
    addressKey: string;
    isAppCustomer: boolean;
    isGrowthPartner: boolean;
    isExternalMerchantSellerOnly: boolean;
    marketingPermission: boolean;
    unsubscribed: boolean;
  }>,
): Array<{ recipientRef: string; addressKey: string }> {
  const eligible = rows.filter((r) => {
    if (r.unsubscribed) return false;
    if (!r.marketingPermission) return false;
    if (r.isExternalMerchantSellerOnly) {
      return AIPIFY_NEWSLETTER_AUDIENCE_RULES.includeExternalMerchantSellersByDefault;
    }
    return r.isAppCustomer || r.isGrowthPartner;
  });
  return dedupeNewsletterRecipients(
    eligible.map((r) => ({ recipientRef: r.recipientRef, addressKey: r.addressKey })),
  );
}
