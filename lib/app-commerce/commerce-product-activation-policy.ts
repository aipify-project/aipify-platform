/**
 * Commerce activation policy — only operational products may open for purchase.
 * Never invents prices. Booking/Rental stay closed until Agent 5 readiness + owner YES.
 * Design Pack stays closed until YES_DESIGN_PACK_CHECKOUT_LIVE.
 */

export type CommerceProductFamily =
  | "kompis_web"
  | "kompis_bedrift"
  | "sales_partner"
  | "design_pack"
  | "aipify_booking"
  | "aipify_rental";

export type CommerceActivationState =
  | "operational_catalog"
  | "gated_owner_yes"
  | "coming_soon_agent"
  | "never_auto_open";

export type CommerceProductActivationRow = {
  family: CommerceProductFamily;
  /** May appear in Product Center / seller materials as published info. */
  presentInCatalog: boolean;
  /** May receive a purchase CTA when checkout flags + org gate are green. */
  mayOpenPurchase: boolean;
  activation: CommerceActivationState;
  ownerYesRequired: string | null;
  owningAgent: "agent_1" | "agent_2" | "agent_4" | "agent_5";
  notes: string;
};

export const COMMERCE_PRODUCT_ACTIVATION_POLICY_V3: readonly CommerceProductActivationRow[] = [
  {
    family: "kompis_web",
    presentInCatalog: true,
    mayOpenPurchase: true,
    activation: "operational_catalog",
    ownerYesRequired: "YES_PRODUCTION_CHECKOUT_FLAGS + YES_AUTHORIZED_CUSTOMER_ORG",
    owningAgent: "agent_1",
    notes: "Free plan + paid capacity via sealed catalog; checkout fail-closed until YES.",
  },
  {
    family: "kompis_bedrift",
    presentInCatalog: true,
    mayOpenPurchase: true,
    activation: "operational_catalog",
    ownerYesRequired: "YES_PRODUCTION_CHECKOUT_FLAGS + YES_AUTHORIZED_CUSTOMER_ORG",
    owningAgent: "agent_2",
    notes: "Agent 2 owns Bedrift knowledge/runtime; Agent 1 owns commercial purchase path.",
  },
  {
    family: "sales_partner",
    presentInCatalog: true,
    mayOpenPurchase: true,
    activation: "operational_catalog",
    ownerYesRequired: "YES_PRODUCTION_CHECKOUT_FLAGS + YES_AUTHORIZED_CUSTOMER_ORG",
    owningAgent: "agent_1",
    notes: "Tenant commercial SKU. Aipify CSP sellers never require this purchase.",
  },
  {
    family: "design_pack",
    presentInCatalog: true,
    mayOpenPurchase: false,
    activation: "gated_owner_yes",
    ownerYesRequired: "YES_DESIGN_PACK_CHECKOUT_LIVE",
    owningAgent: "agent_4",
    notes: "One-time add-on; Agent 4 Page Studio / Design Pack readiness.",
  },
  {
    family: "aipify_booking",
    presentInCatalog: true,
    mayOpenPurchase: false,
    activation: "coming_soon_agent",
    ownerYesRequired: "Agent 5 operational readiness + separate owner YES",
    owningAgent: "agent_5",
    notes: "51 LIVE bindings preserved; purchasable=false until Agent 5 confirms.",
  },
  {
    family: "aipify_rental",
    presentInCatalog: true,
    mayOpenPurchase: false,
    activation: "coming_soon_agent",
    ownerYesRequired: "Agent 5 operational readiness + separate owner YES",
    owningAgent: "agent_5",
    notes: "51 LIVE bindings preserved; purchasable=false until Agent 5 confirms.",
  },
] as const;

export function getCommerceActivationRow(
  family: CommerceProductFamily,
): CommerceProductActivationRow {
  const row = COMMERCE_PRODUCT_ACTIVATION_POLICY_V3.find((r) => r.family === family);
  if (!row) {
    return {
      family,
      presentInCatalog: false,
      mayOpenPurchase: false,
      activation: "never_auto_open",
      ownerYesRequired: null,
      owningAgent: "agent_1",
      notes: "Unknown family — fail closed.",
    };
  }
  return row;
}

export function listPurchaseBlockedFamilies(): CommerceProductFamily[] {
  return COMMERCE_PRODUCT_ACTIVATION_POLICY_V3.filter((r) => !r.mayOpenPurchase).map(
    (r) => r.family,
  );
}
