/**
 * Design Pack — paid add-on for Kompis Web + Kompis Bedrift.
 * Feature owner: CUSTOMER APP (presentation) · Agent 1 owns catalog price/checkout.
 * No price hardcode. No manual license activation.
 */

import { KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY } from "@/lib/core/access-control-plane/capability-catalog";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

export const DESIGN_PACK_PRODUCT_KEY = "design_pack" as const;
export const DESIGN_PACK_CAPABILITY_KEY = KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY;

export const DESIGN_PACK_PRODUCT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  capabilityKey: DESIGN_PACK_CAPABILITY_KEY,
  products: ["kompisWeb", "kompisBedrift"] as const,
  catalogCategory: "addons" as const,
  /** Learn more always visible; purchase CTA only when Agent 1 allows */
  learnMoreHref: "/app/store?product=design_pack",
  purchaseOwner: "agent_1_central_catalog" as const,
  /** Explicitly not approved — never seed Stripe or UI prices */
  proposedPriceNote: "249_NOK_monthly_ex_vat_NOT_APPROVED",
  priceHardcoded: false,
  purchaseCtaAllowed: COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed,
  /**
   * Owner must choose before purchase activation.
   * Current Appearance draft storage is organization workspace (not per-install).
   */
  siteScope: "OWNER_DECISION_REQUIRED" as const,
  siteScopeOptions: ["workspace_all_sites", "per_site_license"] as const,
} as const;

export type DesignPackEntitlement =
  | { kind: "entitled"; active: true }
  | { kind: "not_entitled"; active: false; reason: "missing_entitlement" | "checkout_blocked" }
  | { kind: "unknown"; active: false; reason: "status_unavailable" };

export function resolveDesignPackEntitlement(input: {
  activeProductKeys?: readonly string[] | null;
}): DesignPackEntitlement {
  const keys = input.activeProductKeys;
  if (!keys) {
    return { kind: "unknown", active: false, reason: "status_unavailable" };
  }
  if (keys.includes(DESIGN_PACK_PRODUCT_KEY)) {
    return { kind: "entitled", active: true };
  }
  if (!DESIGN_PACK_PRODUCT.purchaseCtaAllowed) {
    return { kind: "not_entitled", active: false, reason: "checkout_blocked" };
  }
  return { kind: "not_entitled", active: false, reason: "missing_entitlement" };
}

export function canUsePremiumDesignThemes(entitlement: DesignPackEntitlement): boolean {
  return entitlement.active === true;
}
