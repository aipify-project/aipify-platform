/**
 * Public commercial conversion + global SEO contract V12.
 * Extends V11 host map / honest hreflang with partner CTA clarity and
 * WebSite JSON-LD — no parallel checkout, no invented prices.
 */

import {
  PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V11,
  PUBLIC_CUSTOMER_JOURNEY_V11_STEPS,
  PUBLIC_INTENTIONAL_NOINDEX_PATHS_V11,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_JOURNEY_RELEASE_TARGETS_V11,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V11,
  PUBLIC_SITEMAP_PATHS_V11,
  assertPublicJourneyPurchaseGateClosed,
  publicJourneyCtaKind,
} from "@/lib/marketing/public-customer-journey-v11";
import {
  CUSTOMER_APP_RELEASE_TARGET_V11,
  PUBLIC_MARKETING_RELEASE_TARGET_V11,
  PUBLIC_TO_APP_HANDOFF_V11,
  PUBLIC_WEBSITE_HOSTS_V11,
} from "@/lib/marketing/public-website-hosts-v11";

export const PUBLIC_COMMERCIAL_CONVERSION_V12_ID =
  "AIPIFY_PUBLIC_COMMERCIAL_CONVERSION_AND_GLOBAL_SEO_MASTER_V12" as const;

export {
  PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V11 as PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V12,
  PUBLIC_CUSTOMER_JOURNEY_V11_STEPS as PUBLIC_CUSTOMER_JOURNEY_V12_STEPS,
  PUBLIC_INTENTIONAL_NOINDEX_PATHS_V11 as PUBLIC_INTENTIONAL_NOINDEX_PATHS_V12,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_JOURNEY_RELEASE_TARGETS_V11 as PUBLIC_JOURNEY_RELEASE_TARGETS_V12,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V11 as PUBLIC_PARTNER_PROGRAM_DISTINCTION_V12,
  PUBLIC_SITEMAP_PATHS_V11 as PUBLIC_SITEMAP_PATHS_V12,
  PUBLIC_WEBSITE_HOSTS_V11 as PUBLIC_WEBSITE_HOSTS_V12,
  PUBLIC_MARKETING_RELEASE_TARGET_V11 as PUBLIC_MARKETING_RELEASE_TARGET_V12,
  CUSTOMER_APP_RELEASE_TARGET_V11 as CUSTOMER_APP_RELEASE_TARGET_V12,
  PUBLIC_TO_APP_HANDOFF_V11 as PUBLIC_TO_APP_HANDOFF_V12,
  assertPublicJourneyPurchaseGateClosed,
  publicJourneyCtaKind,
};

/**
 * Public sales chrome must never send “Become a seller” (Growth Partners apply)
 * to the Certified Sales Partner recruitment path — or the reverse.
 */
export const PUBLIC_PARTNER_CTA_SEPARATION_V12 = {
  growthPartnersApplyHref: "/growth-partners#apply",
  growthPartnersInfoHref: "/growth-partners",
  certifiedSalesPartnerHref: "/certified-sales-partner",
  analytics: {
    growthPartnersApply: "kompis_web_sales_growth_partners_apply",
    growthPartnersInfo: "kompis_web_sales_growth_partners_info",
    certifiedSalesPartner: "kompis_web_sales_certified_sales_partner",
  },
} as const;

/** Structured data expected on public sales home (Organization + SoftwareApplication + WebSite). */
export const PUBLIC_SALES_JSON_LD_TYPES_V12 = [
  "Organization",
  "SoftwareApplication",
  "WebSite",
] as const;

/**
 * Merge/deploy gate for V12: Agent 1 must document Production Core env before
 * any merge that triggers Production deploy (NEXT_PUBLIC_SUPABASE_URL must not
 * point Staging while anon/key are Production).
 */
export const PUBLIC_V12_PRODUCTION_MERGE_GATE = {
  blockedUntil: "agent_1_production_core_env_documented",
  productionProjectRef: "qbcqoixhrvhnuwphefvw",
  stagingProjectRef: "auedugihkduoaikfusqe",
  purchaseCtaAllowed: false as const,
} as const;

export function assertPartnerCtaHrefsSeparated(hrefs: {
  becomeSeller: string;
  certifiedSalesPartner: string;
}): { ok: true } {
  if (hrefs.becomeSeller === hrefs.certifiedSalesPartner) {
    throw new Error("partner_cta_hrefs_must_differ");
  }
  if (!hrefs.becomeSeller.startsWith("/growth-partners")) {
    throw new Error("become_seller_must_target_growth_partners");
  }
  if (!hrefs.certifiedSalesPartner.startsWith("/certified-sales-partner")) {
    throw new Error("certified_sales_partner_href_mismatch");
  }
  return { ok: true };
}
