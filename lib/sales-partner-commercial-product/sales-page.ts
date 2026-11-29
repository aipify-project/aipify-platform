/**
 * Commercial Sales Partner sales-page view model.
 * Checkout stays fail-closed until Agent 1 confirms gates.
 */

import { resolveAppCommerceCheckoutGate } from "@/lib/app-commerce/checkout-policy";
import { SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION } from "@/lib/sales-partner-commercial-license";
import {
  presentSalesPartnerCatalogLevels,
  type PublishedSalesPartnerLevelRow,
  type SalesPartnerLevelPresentation,
} from "./catalog-pricing";
import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
} from "./constants";

export const SALES_PARTNER_COMMERCIAL_MARKETPLACE_ROUTE = "/app/store" as const;

export type SalesPartnerFeatureAvailability = "available" | "coming_soon" | "depends_agent";

export type SalesPartnerFeatureRow = {
  id: string;
  availability: SalesPartnerFeatureAvailability;
  agentDependency: "none" | "agent1" | "agent3" | "agent4_partial";
};

export const SALES_PARTNER_COMMERCIAL_FEATURES: SalesPartnerFeatureRow[] = [
  { id: "seller_portal", availability: "available", agentDependency: "none" },
  { id: "admin_capacity", availability: "available", agentDependency: "agent4_partial" },
  { id: "white_label_branding", availability: "coming_soon", agentDependency: "agent4_partial" },
  { id: "standard_email_library", availability: "available", agentDependency: "agent4_partial" },
  { id: "marketing_materials", availability: "available", agentDependency: "none" },
  { id: "checkout_purchase", availability: "depends_agent", agentDependency: "agent1" },
  { id: "live_email_send", availability: "depends_agent", agentDependency: "agent1" },
  { id: "seller_broadcast", availability: "depends_agent", agentDependency: "agent3" },
];

export type SalesPartnerSalesPageModel = {
  productKey: typeof SALES_PARTNER_COMMERCIAL_PRODUCT_KEY;
  route: typeof SALES_PARTNER_COMMERCIAL_SALES_ROUTE;
  freeCspSeparate: true;
  tenantProgramId: string;
  levels: SalesPartnerLevelPresentation[];
  features: SalesPartnerFeatureRow[];
  checkout: {
    enabled: boolean;
    productionClosed: true;
    reasons: string[];
  };
  purchaseUiAllowed: false;
  brandingRoute: typeof SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE;
  emailTemplatesRoute: typeof SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE;
  onboardingRoute: typeof SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE;
  marketplaceRoute: typeof SALES_PARTNER_COMMERCIAL_MARKETPLACE_ROUTE;
  vatNoteKey: "ex_vat_monthly";
  sameFeaturesCapacityDiffers: true;
};

export function buildSalesPartnerSalesPageModel(input?: {
  catalogLevels?: PublishedSalesPartnerLevelRow[] | null;
  env?: Record<string, string | undefined>;
}): SalesPartnerSalesPageModel {
  const gate = resolveAppCommerceCheckoutGate(input?.env);
  const purchaseAllowed =
    SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION.purchaseUi.mayClaimPurchasableBeforePaymentIntegration;

  return {
    productKey: SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
    route: SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
    freeCspSeparate: true,
    tenantProgramId: SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION.tenantCommercialProgram.id,
    levels: presentSalesPartnerCatalogLevels(input?.catalogLevels),
    features: SALES_PARTNER_COMMERCIAL_FEATURES.map((f) => {
      if (f.id === "checkout_purchase" && !gate.checkoutEnabled) {
        return { ...f, availability: "depends_agent" as const };
      }
      if (f.id === "white_label_branding") {
        return { ...f, availability: "available" as const };
      }
      return f;
    }),
    checkout: {
      enabled: gate.checkoutEnabled && purchaseAllowed,
      productionClosed: true,
      reasons: [
        ...gate.reasons,
        ...(purchaseAllowed ? [] : ["purchase_ui_not_activated"]),
      ],
    },
    purchaseUiAllowed: false,
    brandingRoute: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
    emailTemplatesRoute: SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
    onboardingRoute: SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
    marketplaceRoute: SALES_PARTNER_COMMERCIAL_MARKETPLACE_ROUTE,
    vatNoteKey: "ex_vat_monthly",
    sameFeaturesCapacityDiffers: true,
  };
}
