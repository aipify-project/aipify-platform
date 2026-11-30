/**
 * Marketing footer policy gate (V22).
 * Owner must approve before promotional Growth Partner CTA is enabled for sends.
 * This module never invents consent.
 */

/** Owner YES_V22_MARKETING_FOOTER_POLICY — CTA still requires recipient permission. */
export const MARKETING_FOOTER_POLICY_ACTIVATED = true as const;

export type MarketingFooterPolicyDecision =
  | { allowed: true; reason: "policy_activated_and_recipient_eligible" }
  | {
      allowed: false;
      reason:
        | "policy_not_activated"
        | "no_marketing_permission"
        | "transactional_required"
        | "merchant_third_party_without_permission"
        | "unsubscribed";
    };

export type MarketingFooterPolicyInput = {
  /** Lawful marketing permission for this recipient — never fabricate. */
  recipientMarketingPermission: boolean;
  /** Strictly necessary / auth / support correspondence. */
  transactionalRequired: boolean;
  /** External merchant-controlled audience without Aipify marketing agreement. */
  merchantThirdPartyAudience?: boolean;
  unsubscribed?: boolean;
};

/**
 * Evaluate whether the recruitment CTA section may render for a send.
 * Structure always available; promotional section only when allowed.
 */
export function evaluateMarketingFooterPolicy(
  input: MarketingFooterPolicyInput,
): MarketingFooterPolicyDecision {
  if (!MARKETING_FOOTER_POLICY_ACTIVATED) {
    return { allowed: false, reason: "policy_not_activated" };
  }
  if (input.transactionalRequired) {
    return { allowed: false, reason: "transactional_required" };
  }
  if (input.unsubscribed) {
    return { allowed: false, reason: "unsubscribed" };
  }
  if (input.merchantThirdPartyAudience && !input.recipientMarketingPermission) {
    return { allowed: false, reason: "merchant_third_party_without_permission" };
  }
  if (!input.recipientMarketingPermission) {
    return { allowed: false, reason: "no_marketing_permission" };
  }
  return { allowed: true, reason: "policy_activated_and_recipient_eligible" };
}

export function assertMarketingFooterPolicyActivated(): void {
  if (!MARKETING_FOOTER_POLICY_ACTIVATED) {
    throw new Error("marketing_footer_policy_expected_activated");
  }
}
