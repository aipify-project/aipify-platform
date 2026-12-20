import { isCspAcademyBlockedStatus } from "./academy/learner-access";
import { isCspPublicSellingStatus } from "./public-csp-referral-status";

/**
 * Certified seller signature badges require a selling CSP relation.
 * Approval, Academy training, or a passed exam alone never show the badge.
 */
export function certifiedSellerSignaturePartnerActive(input: {
  cspStatus?: string | null;
  growthStatus?: string | null;
}): boolean {
  if (isCspAcademyBlockedStatus(input.cspStatus) || isCspAcademyBlockedStatus(input.growthStatus)) {
    return false;
  }
  return isCspPublicSellingStatus(input.cspStatus);
}
