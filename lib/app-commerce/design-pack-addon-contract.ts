/**
 * Design Pack add-on — Agent 1 commercial contract coordinated with Agent 2.
 * Price 249 NOK/mo ex VAT is NOT approved. No Stripe bind, seed, or sale.
 */

import { DESIGN_PACK_AGENT1_CONTRACT } from "@/lib/kompis-design-pack/agent1-contract";
import {
  DESIGN_PACK_PRODUCT,
  DESIGN_PACK_PRODUCT_KEY,
} from "@/lib/kompis-design-pack/product";

export const DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  productType: "addon" as const,
  dependsOn: ["kompisWeb", "kompisBedrift"] as const,
  billingKindsAllowed: ["month", "year", "one_time"] as const,
  /** Explicit: proposed amount must never be treated as catalog truth. */
  proposedAmountMinorNokExVat: null,
  proposedPriceNote: DESIGN_PACK_PRODUCT.proposedPriceNote,
  priceApproved: false,
  stripeBindAllowed: false,
  purchaseCtaAllowed: false,
  entitlementKey: DESIGN_PACK_PRODUCT_KEY,
  agent1: DESIGN_PACK_AGENT1_CONTRACT,
  openYesId: "YES_DESIGN_PACK_OWNER_PRICE" as const,
} as const;

export type DesignPackAddonPublishGate =
  | { allowed: false; reason: "price_not_approved" | "stripe_bind_forbidden" | "cta_closed" }
  | { allowed: true };

export function decideDesignPackAddonPublish(input?: {
  ownerApprovedAmountMinor?: number | null;
  stripePriceId?: string | null;
}): DesignPackAddonPublishGate {
  void input;
  if (!DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.priceApproved) {
    return { allowed: false, reason: "price_not_approved" };
  }
  if (!DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.stripeBindAllowed) {
    return { allowed: false, reason: "stripe_bind_forbidden" };
  }
  if (!DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.purchaseCtaAllowed) {
    return { allowed: false, reason: "cta_closed" };
  }
  return { allowed: true };
}

/** Reject any attempt to treat 24900 minor as approved. */
export function isDesignPackForbiddenHardcodedPrice(amountMinor: number | null | undefined): boolean {
  return amountMinor === 24900;
}
