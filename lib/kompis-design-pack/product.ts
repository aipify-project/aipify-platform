/**
 * Design Pack — paid add-on for Kompis/Buddy Web (+ Bedrift theme reuse).
 * Feature owner: CUSTOMER APP (presentation) · Agent 1 owns Stripe/checkout/entitlement DTO.
 *
 * Owner product policy APPROVED (2026-11-30):
 *   YES_DESIGN_PACK_OWNER_PRICE · YES_DESIGN_PACK_SITE_SCOPE
 * Stripe create, purchase CTA, SQL apply, public bind remain separately gated.
 */

import { KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY } from "@/lib/core/access-control-plane/capability-catalog";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

export const DESIGN_PACK_PRODUCT_KEY = "design_pack" as const;
export const DESIGN_PACK_CAPABILITY_KEY = KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY;

/** Owner-approved commercial terms — catalog/Stripe bind still Agent 1 + separate YES. */
export const DESIGN_PACK_OWNER_APPROVED_COMMERCIAL = {
  productName: "Aipify Design Pack",
  /** Owner mandate 2026-12-05: 499 NOK supersedes prior 249 NOK policy amount. */
  amountMinorNokExVat: 49900,
  currency: "NOK",
  vatExcluded: true,
  billingKind: "one_time" as const,
  siteScope: "per_site_license" as const,
  requiresActiveKompisWeb: true,
  includesAllCurrentAndFuturePremiumThemes: true,
  standardThemesRemainFree: true,
  /** Policy approved — not authorization to create Stripe prices or charge. */
  pricePolicyApproved: true,
  openYesFulfilled: ["YES_DESIGN_PACK_OWNER_PRICE", "YES_DESIGN_PACK_SITE_SCOPE"] as const,
} as const;

export const DESIGN_PACK_PRODUCT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  capabilityKey: DESIGN_PACK_CAPABILITY_KEY,
  products: ["kompisWeb", "kompisBedrift"] as const,
  catalogCategory: "addons" as const,
  /**
   * Canonical discovery surface — APP Explore with Design Pack focus.
   * Do not use /app/store?product=design_pack (dead / non-working deep link).
   * `features` opens the product-info modal; `product` is accepted as an alias on /app/explore.
   */
  learnMoreHref: "/app/explore?features=design_pack",
  manageHref: "/app/website-kompis/design-studio",
  purchaseOwner: "agent_1_central_catalog" as const,
  /** Policy note — never render this string as a customer price without Core variants. */
  approvedPriceNote: "49900_NOK_minor_ex_vat_one_time_OWNER_APPROVED_NOT_STRIPE_LIVE",
  priceHardcoded: false,
  /** CTA stays closed until Agent 1 flips commercial runtime after Stripe bind YES. */
  purchaseCtaAllowed: COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed,
  siteScope: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.siteScope,
  siteScopeOptions: ["workspace_all_sites", "per_site_license"] as const,
  dependsOnProductKeys: ["kompis_web", "website_kompis"] as const,
} as const;

export type DesignPackEntitlement =
  | { kind: "entitled"; active: true; installId: string }
  | {
      kind: "not_entitled";
      active: false;
      reason:
        | "missing_entitlement"
        | "checkout_blocked"
        | "missing_site_scope"
        | "requires_kompis_web"
        | "wrong_site";
    }
  | { kind: "unknown"; active: false; reason: "status_unavailable" };

/**
 * Premium unlock is per website (install). Org-wide product key alone never unlocks.
 * Agent 1 must project entitledInstallIds after verified payment.
 */
export function resolveDesignPackEntitlement(input: {
  activeProductKeys?: readonly string[] | null;
  entitledInstallIds?: readonly string[] | null;
  selectedInstallId?: string | null;
  hasActiveKompisWeb?: boolean | null;
}): DesignPackEntitlement {
  const selected = typeof input.selectedInstallId === "string" ? input.selectedInstallId.trim() : "";
  if (!selected) {
    return { kind: "not_entitled", active: false, reason: "missing_site_scope" };
  }

  if (input.hasActiveKompisWeb === false) {
    return { kind: "not_entitled", active: false, reason: "requires_kompis_web" };
  }

  const installs = input.entitledInstallIds;
  if (installs === null || installs === undefined) {
    // Fail-closed: org-level design_pack without install list is not site license proof.
    if (input.activeProductKeys === null || input.activeProductKeys === undefined) {
      return { kind: "unknown", active: false, reason: "status_unavailable" };
    }
    return { kind: "not_entitled", active: false, reason: "missing_entitlement" };
  }

  if (installs.includes(selected)) {
    return { kind: "entitled", active: true, installId: selected };
  }

  if (!DESIGN_PACK_PRODUCT.purchaseCtaAllowed) {
    return { kind: "not_entitled", active: false, reason: "checkout_blocked" };
  }
  return { kind: "not_entitled", active: false, reason: "wrong_site" };
}

export function canUsePremiumDesignThemes(entitlement: DesignPackEntitlement): boolean {
  return entitlement.active === true;
}

/**
 * CTA honesty (Agent 1 checkout gate):
 * - purchaseCtaAllowed=false → discover / view Design Pack (never promise buy)
 * - purchaseCtaAllowed=true → Buy Design Pack
 * Public bind / writer failures must not use a purchase CTA as the remedy.
 */
export type DesignPackExploreCtaKind = "view" | "buy";

export function resolveDesignPackExploreCtaKind(
  purchaseCtaAllowed: boolean = DESIGN_PACK_PRODUCT.purchaseCtaAllowed,
): DesignPackExploreCtaKind {
  return purchaseCtaAllowed ? "buy" : "view";
}
