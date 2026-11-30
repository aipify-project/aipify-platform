/**
 * Agent 1 coordination — Design Pack commerce / license (Agent 2 does not own checkout).
 * Feature owner: CUSTOMER APP presentation · Agent 1: catalog price, Stripe, entitlement DTO.
 */

import { DESIGN_PACK_PRODUCT, DESIGN_PACK_PRODUCT_KEY } from "./product";
import { KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY } from "./themes";

/** Exact handoff for Agent 1 — no price seed from Agent 2. */
export const DESIGN_PACK_AGENT1_CONTRACT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  capabilityKey: KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY,
  surfaces: DESIGN_PACK_PRODUCT.products,
  catalogCategory: DESIGN_PACK_PRODUCT.catalogCategory,
  learnMoreHref: DESIGN_PACK_PRODUCT.learnMoreHref,
  purchaseCtaAllowed: DESIGN_PACK_PRODUCT.purchaseCtaAllowed,
  priceHardcoded: false,
  proposedPriceNote: DESIGN_PACK_PRODUCT.proposedPriceNote,
  requiredFromAgent1: [
    "Catalog product row for design_pack (no invented price)",
    "Stripe price binding only after owner-approved amount",
    "Entitlement DTO includes design_pack when paid",
    "loadSubscriptionProductReads / APP catalog marks entitlementActive",
    "purchaseCtaAllowed remains false until live checkout YES",
    "Variant/interval/commission contracts via Agent 1 Core (not Agent 2 UI)",
    "Confirm Design Pack site scope: workspace_all_sites vs per_site_license (owner decision required before purchase activation)",
  ],
  forbiddenFromAgent2: [
    "Stripe price create",
    "Hardcoded 249 NOK in UI",
    "Manual license activation",
    "Checkout CTA while purchaseCtaAllowed=false",
    "Seed design_pack Stripe price/product before YES_DESIGN_PACK_OWNER_PRICE",
    "Invent site-scope policy without owner decision",
  ],
  /** Core policy not yet confirmed — do not activate purchase until decided. */
  siteScopeDecisionRequired: {
    openYesId: "YES_DESIGN_PACK_SITE_SCOPE",
    options: ["workspace_all_sites", "per_site_license"] as const,
    currentAppearanceDraftScope: "organization_workspace_settings_not_per_install",
    note: "Appearance draft table is organization-scoped today; site selector is UX context only until per-site storage ships.",
  },
  openYesId: "YES_DESIGN_PACK_OWNER_PRICE",
  /** See lib/app-commerce/design-pack-addon-contract.ts */
  addonContractPath: "lib/app-commerce/design-pack-addon-contract.ts",
} as const;
