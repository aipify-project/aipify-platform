/**
 * Public commercial readiness journey V11 — extends V10 with host release targets.
 * Cookie UI locales remain; they are not separate indexable URLs.
 */

import {
  PUBLIC_CUSTOMER_JOURNEY_V10_STEPS,
  PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10,
  PUBLIC_SITEMAP_PATHS_V10,
  assertPublicJourneyPurchaseGateClosed,
  type PublicJourneyStep,
} from "@/lib/marketing/public-customer-journey-v10";
import {
  CUSTOMER_APP_RELEASE_TARGET_V11,
  PUBLIC_MARKETING_RELEASE_TARGET_V11,
  PUBLIC_TO_APP_HANDOFF_V11,
  PUBLIC_WEBSITE_HOSTS_V11_ID,
} from "@/lib/marketing/public-website-hosts-v11";

export const PUBLIC_CUSTOMER_JOURNEY_V11_ID = PUBLIC_WEBSITE_HOSTS_V11_ID;

export {
  PUBLIC_CUSTOMER_JOURNEY_V10_STEPS as PUBLIC_CUSTOMER_JOURNEY_V11_STEPS,
  PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10 as PUBLIC_INTENTIONAL_NOINDEX_PATHS_V11,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10 as PUBLIC_PARTNER_PROGRAM_DISTINCTION_V11,
  PUBLIC_SITEMAP_PATHS_V10 as PUBLIC_SITEMAP_PATHS_V11,
  assertPublicJourneyPurchaseGateClosed,
};

export const PUBLIC_JOURNEY_RELEASE_TARGETS_V11 = {
  marketing: PUBLIC_MARKETING_RELEASE_TARGET_V11,
  app: CUSTOMER_APP_RELEASE_TARGET_V11,
  appHandoff: PUBLIC_TO_APP_HANDOFF_V11,
} as const;

/**
 * Cookie/UI locale is not a distinct crawlable URL. Public indexable pages must
 * emit canonical only — never reciprocal hreflang pointing every language tag at
 * the same URL (false alternates).
 */
export const PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V11 = {
  cookieLocalesSupported: ["en", "no", "sv", "da", "pl", "uk", "es"] as const,
  emitFalseSameUrlHreflang: false as const,
  reason:
    "Cookie locale switches content on one URL; Google-indexable alternates require distinct URLs.",
} as const;

export function publicJourneyCtaKind(step: PublicJourneyStep): "info" | "establish" | "auth" | "gated_checkout" | "partner_apply" {
  switch (step.id) {
    case "authorized_checkout":
      return "gated_checkout";
    case "establish_workspace":
      return "establish";
    case "sign_in":
      return "auth";
    case "growth_partners_apply":
    case "certified_sales_partner_apply":
      return "partner_apply";
    default:
      return "info";
  }
}
