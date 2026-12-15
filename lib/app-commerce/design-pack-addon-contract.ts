/**
 * Design Pack add-on — Agent 1 commercial contract coordinated with Agent 2.
 * Owner approved 499 NOK one-time ex VAT · per website (supersedes 249). Stripe bind still gated.
 */

import { DESIGN_PACK_AGENT1_CONTRACT } from "@/lib/kompis-design-pack/agent1-contract";
import {
  DESIGN_PACK_OWNER_APPROVED_COMMERCIAL,
  DESIGN_PACK_PRODUCT,
  DESIGN_PACK_PRODUCT_KEY,
} from "@/lib/kompis-design-pack/product";

export const DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  productType: "addon" as const,
  dependsOn: ["kompisWeb", "kompisBedrift", "kompis_web", "website_kompis"] as const,
  billingKindsAllowed: ["one_time"] as const,
  /** Owner-approved amount — catalog may bind only after Stripe YES. */
  approvedAmountMinorNokExVat: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.amountMinorNokExVat,
  approvedPriceNote: DESIGN_PACK_PRODUCT.approvedPriceNote,
  priceApproved: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.pricePolicyApproved,
  siteScope: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.siteScope,
  /**
   * Owner LIVE manifest Price ID (mapping reference only).
   * Must retrieve type=one_time before bind; stripeBindAllowed remains false.
   */
  ownerManifestStripePriceId: "price_1UkRu5JYPkrdM68VKnLrnxNj" as const,
  stripeBindAllowed: false,
  purchaseCtaAllowed: false,
  entitlementKey: DESIGN_PACK_PRODUCT_KEY,
  agent1: DESIGN_PACK_AGENT1_CONTRACT,
  openYesId: "YES_DESIGN_PACK_STRIPE_BIND" as const,
} as const;

export type DesignPackAddonPublishGate =
  | {
      allowed: false;
      reason: "price_not_approved" | "stripe_bind_forbidden" | "cta_closed" | "site_scope_not_per_site";
    }
  | { allowed: true };

export function decideDesignPackAddonPublish(input?: {
  ownerApprovedAmountMinor?: number | null;
  stripePriceId?: string | null;
  stripeBindOwnerYes?: boolean;
  checkoutLiveOwnerYes?: boolean;
}): DesignPackAddonPublishGate {
  if (!DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.priceApproved) {
    return { allowed: false, reason: "price_not_approved" };
  }
  if (DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.siteScope !== "per_site_license") {
    return { allowed: false, reason: "site_scope_not_per_site" };
  }
  if (
    input?.ownerApprovedAmountMinor != null &&
    input.ownerApprovedAmountMinor !== DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.amountMinorNokExVat
  ) {
    return { allowed: false, reason: "price_not_approved" };
  }
  if (
    !input?.stripeBindOwnerYes ||
    !input?.stripePriceId?.trim() ||
    !DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.stripeBindAllowed
  ) {
    return { allowed: false, reason: "stripe_bind_forbidden" };
  }
  if (!input?.checkoutLiveOwnerYes || !DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.purchaseCtaAllowed) {
    return { allowed: false, reason: "cta_closed" };
  }
  return { allowed: true };
}

/** True when amount matches owner-approved minor — still must not be hardcoded in UI. */
export function isDesignPackOwnerApprovedAmount(
  amountMinor: number | null | undefined,
): boolean {
  return amountMinor === DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.amountMinorNokExVat;
}

/** Reject UI/code that treats the approved amount as a hardcoded customer-facing price string. */
export function isDesignPackUiHardcodedPriceLeak(source: string): boolean {
  // Never hardcode customer-facing Design Pack amounts — Core/catalog owns display.
  return (
    /\b249\s*NOK\b/i.test(source) ||
    /\b24900\b/.test(source) ||
    /\b499\s*NOK\b/i.test(source) ||
    /\b49900\b/.test(source)
  );
}

/**
 * Compatibility alias — owner approved the amount, but Agent 2 must still not hardcode it into UI.
 * Returns true when the amount matches the approved minor (treat as forbidden hardcode target).
 */
export function isDesignPackForbiddenHardcodedPrice(
  amountMinor: number | null | undefined,
): boolean {
  return isDesignPackOwnerApprovedAmount(amountMinor);
}

/** Compatibility alias for older readers expecting a null proposed amount field. */
export const proposedAmountMinorNokExVat =
  DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.approvedAmountMinorNokExVat;
