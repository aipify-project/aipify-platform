/**
 * Public customer journey V10 — coherent sales path for Aipify / Kompis Web /
 * Kompis Bedrift discovery and Sales Partner programs.
 * No parallel checkout, no invented prices, purchase CTA stays closed.
 */

import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

export const PUBLIC_CUSTOMER_JOURNEY_V10_ID =
  "AIPIFY_PUBLIC_GROWTH_CUSTOMER_JOURNEY_MASTER_V10" as const;

/** Gate from Agent 1 commercial runtime — never open live purchase here. */
export const PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED =
  COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed;

export type PublicJourneyStepId =
  | "discover"
  | "understand_product"
  | "understand_pricing"
  | "establish_workspace"
  | "sign_in"
  | "app_catalog"
  | "authorized_checkout"
  | "support"
  | "growth_partners_apply"
  | "certified_sales_partner_apply";

export type PublicJourneyStep = {
  id: PublicJourneyStepId;
  path: string;
  indexable: boolean;
  inSitemap: boolean;
  ctaLabelKey: string;
  notes: string;
};

/**
 * Ordered public journey. Checkout is documented but gated closed until Agent 1 opens it.
 */
export const PUBLIC_CUSTOMER_JOURNEY_V10_STEPS: readonly PublicJourneyStep[] = [
  {
    id: "discover",
    path: "/",
    indexable: true,
    inSitemap: true,
    ctaLabelKey: "home",
    notes: "Kompis Web / Buddy Web sales home — product + pricing sections on-page.",
  },
  {
    id: "understand_product",
    path: "/#product",
    indexable: true,
    inSitemap: false,
    ctaLabelKey: "product",
    notes: "Same URL as home; section anchor. Legacy /product stays noindex.",
  },
  {
    id: "understand_pricing",
    path: "/#pricing",
    indexable: true,
    inSitemap: false,
    ctaLabelKey: "pricing",
    notes: "Honest checkoutUnavailable hints; no live purchase CTA.",
  },
  {
    id: "establish_workspace",
    path: "/start",
    indexable: false,
    inSitemap: false,
    ctaLabelKey: "start",
    notes: "Intentional noindex; robots Allow for UX; not in sitemap.",
  },
  {
    id: "sign_in",
    path: "/login",
    indexable: false,
    inSitemap: false,
    ctaLabelKey: "login",
    notes: "robots Disallow; APP entry after establish.",
  },
  {
    id: "app_catalog",
    path: "/app",
    indexable: false,
    inSitemap: false,
    ctaLabelKey: "app",
    notes: "Agent 2 APP product selection — Core catalog DTOs only.",
  },
  {
    id: "authorized_checkout",
    path: "/app",
    indexable: false,
    inSitemap: false,
    ctaLabelKey: "checkout",
    notes: "Agent 1 only when purchaseCtaAllowed flips; currently false.",
  },
  {
    id: "support",
    path: "/contact/support",
    indexable: true,
    inSitemap: true,
    ctaLabelKey: "support",
    notes: "Public intake; guest token flow; no support@ mailto.",
  },
  {
    id: "growth_partners_apply",
    path: "/growth-partners",
    indexable: true,
    inSitemap: true,
    ctaLabelKey: "growth_partners",
    notes: "Free approved Aipify Growth Partner seller program — not a paid product SKU.",
  },
  {
    id: "certified_sales_partner_apply",
    path: "/certified-sales-partner",
    indexable: true,
    inSitemap: true,
    ctaLabelKey: "certified_sales_partner",
    notes: "Certified Aipify Sales Partner program (Aipify Group AS) — distinct from Growth Partners apply.",
  },
] as const;

export const PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10 = {
  growthPartners: {
    path: "/growth-partners",
    paidProductSku: false,
    summary: "Free Growth Partners apply / seller attribution program.",
  },
  certifiedSalesPartner: {
    path: "/certified-sales-partner",
    paidProductSku: false,
    summary:
      "Certified Sales Partner recruitment — Aipify Group AS program, not customer Growth Partners product.",
  },
} as const;

/** Sitemap SoT alignment — must match app/sitemap.ts indexable public set. */
export const PUBLIC_SITEMAP_PATHS_V10 = [
  "",
  "/sales-partner",
  "/privacy",
  "/terms",
  "/cookies",
  "/dpa",
  "/subscription-refund",
  "/growth-partners",
  "/certified-sales-partner",
  "/contact/support",
  "/company",
  "/security",
  "/how-aipify-works",
  "/knowledge",
  "/knowledge/articles/what-is-aipify",
  "/knowledge/articles/buddy-web-for-websites",
  "/knowledge/articles/buddy-business-vs-buddy-web",
  "/knowledge/articles/sales-partner-seller-network",
  "/knowledge/articles/become-an-aipify-seller",
  "/knowledge/articles/aipify-app-workspace",
  "/knowledge/articles/aipify-trust-and-security",
  "/knowledge/articles/aipify-common-questions",
] as const;

export const PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10 = [
  "/start",
  "/product",
  "/pricing",
  "/login",
  "/register",
] as const;

export function assertPublicJourneyPurchaseGateClosed(): {
  ok: true;
  purchaseCtaAllowed: false;
} {
  if (PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED !== false) {
    throw new Error("public_journey_purchase_cta_must_stay_false");
  }
  return { ok: true, purchaseCtaAllowed: false };
}

export function publicJourneyStepById(id: PublicJourneyStepId): PublicJourneyStep | undefined {
  return PUBLIC_CUSTOMER_JOURNEY_V10_STEPS.find((s) => s.id === id);
}
