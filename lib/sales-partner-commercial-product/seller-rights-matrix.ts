/**
 * Seller rights / role capabilities for merchant Sales Partner.
 * Separate from Aipify Growth Partners (CSP). Fail-closed until writers YES.
 */

export type SellerProgramKind = "tenant_commercial" | "growth_partners_csp";

export type SellerActorRole =
  | "merchant_owner_admin"
  | "merchant_seller"
  | "growth_partner"
  | "dual_membership";

export type SellerCapability =
  | "manage_sellers"
  | "approve_applications"
  | "activate_seats"
  | "configure_commission"
  | "register_sales_admin"
  | "view_own_sales"
  | "view_own_commissions"
  | "publish_marketing_materials"
  | "consume_published_materials"
  | "manage_sales_links"
  | "compose_program_messages"
  | "read_program_messages"
  | "edit_payout_profile"
  | "access_merchant_settings"
  | "access_growth_partners_plane";

export type SellerCapabilityDecision = {
  capability: SellerCapability;
  allowed: boolean;
  plane: SellerProgramKind | "none";
  reason: string;
};

const MERCHANT_ADMIN_ALLOWED: ReadonlySet<SellerCapability> = new Set([
  "manage_sellers",
  "approve_applications",
  "activate_seats",
  "configure_commission",
  "register_sales_admin",
  "publish_marketing_materials",
  "manage_sales_links",
  "compose_program_messages",
  "read_program_messages",
  "access_merchant_settings",
]);

const MERCHANT_SELLER_ALLOWED: ReadonlySet<SellerCapability> = new Set([
  "view_own_sales",
  "view_own_commissions",
  "consume_published_materials",
  "read_program_messages",
  "edit_payout_profile",
]);

const GROWTH_PARTNER_ALLOWED: ReadonlySet<SellerCapability> = new Set([
  "view_own_sales",
  "view_own_commissions",
  "consume_published_materials",
  "read_program_messages",
  "edit_payout_profile",
  "access_growth_partners_plane",
]);

/**
 * Resolve a capability for an actor in an explicit program context.
 * Dual membership never grants merchant-admin rights from a seller seat,
 * and never grants Growth Partners CSP rights into merchant tenant_commercial.
 */
export function resolveSellerCapability(input: {
  role: SellerActorRole;
  programKind: SellerProgramKind;
  capability: SellerCapability;
  membershipActive?: boolean;
}): SellerCapabilityDecision {
  const active = input.membershipActive !== false;

  if (!active) {
    return {
      capability: input.capability,
      allowed: false,
      plane: "none",
      reason: "membership_inactive",
    };
  }

  if (input.role === "dual_membership") {
    // Dual actors must pick an explicit plane before elevated rights apply.
    if (input.capability === "access_merchant_settings" || input.capability === "manage_sellers") {
      return {
        capability: input.capability,
        allowed: false,
        plane: "none",
        reason: "dual_membership_requires_explicit_plane",
      };
    }
  }

  if (input.programKind === "growth_partners_csp") {
    if (input.capability === "access_merchant_settings" || MERCHANT_ADMIN_ALLOWED.has(input.capability)) {
      if (!GROWTH_PARTNER_ALLOWED.has(input.capability)) {
        return {
          capability: input.capability,
          allowed: false,
          plane: "growth_partners_csp",
          reason: "merchant_admin_forbidden_on_growth_partners_plane",
        };
      }
    }
    const allowed =
      input.role === "growth_partner" || input.role === "dual_membership"
        ? GROWTH_PARTNER_ALLOWED.has(input.capability)
        : false;
    return {
      capability: input.capability,
      allowed,
      plane: "growth_partners_csp",
      reason: allowed ? "growth_partners_seller_scope" : "capability_denied_on_growth_partners_plane",
    };
  }

  // tenant_commercial
  if (input.role === "merchant_owner_admin") {
    const allowed = MERCHANT_ADMIN_ALLOWED.has(input.capability) || MERCHANT_SELLER_ALLOWED.has(input.capability);
    return {
      capability: input.capability,
      allowed,
      plane: "tenant_commercial",
      reason: allowed ? "merchant_owner_admin_scope" : "capability_denied_for_merchant_admin",
    };
  }

  if (input.role === "merchant_seller" || input.role === "dual_membership") {
    const allowed = MERCHANT_SELLER_ALLOWED.has(input.capability);
    return {
      capability: input.capability,
      allowed,
      plane: "tenant_commercial",
      reason: allowed ? "merchant_seller_scope" : "merchant_admin_capability_forbidden_for_seller",
    };
  }

  return {
    capability: input.capability,
    allowed: false,
    plane: "tenant_commercial",
    reason: "role_not_authorized_on_merchant_plane",
  };
}

export const SELLER_RIGHTS_SURFACE = {
  merchantAdminSellers: "/app/sales-partner/sellers",
  merchantSalesRegistration: "/app/sales-partner/sales?tab=sales",
  merchantCommissions: "/app/sales-partner/sales?tab=commissions",
  merchantMaterials: "/app/sales-partner/marketing?tab=materials",
  merchantMessages: "/app/sales-partner/messages",
  merchantSettings: "/app/sales-partner/settings",
  growthPartnersOverview: "/platform/sellers",
  growthPartnersMaterials: "/platform/sellers/materials",
} as const;
