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
import { WORKSPACE_PRODUCT_HEROES } from "@/lib/commercial-packages/product-hero";
import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
} from "./constants";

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

export type SalesPartnerLicensePresentation = {
  active: boolean;
  levelKey: string | null;
  maxActiveSellers: number | null;
  activeSellers: number | null;
  upgradeAvailable: boolean;
  source: "core" | "unavailable";
};

export type SalesPartnerSalesPageModel = {
  productKey: typeof SALES_PARTNER_COMMERCIAL_PRODUCT_KEY;
  route: typeof SALES_PARTNER_COMMERCIAL_SALES_ROUTE;
  marketplaceHref: "/app/store";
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
  /** Approved existing public brand asset — not a synthetic product scene. */
  heroLogoSrc: string | null;
  license: SalesPartnerLicensePresentation;
  sameFeaturesCapacityDiffers: true;
  vatNoteKey: "ex_vat_monthly";
};

export function buildSalesPartnerSalesPageModel(input?: {
  catalogLevels?: PublishedSalesPartnerLevelRow[] | null;
  env?: Record<string, string | undefined>;
  license?: Partial<SalesPartnerLicensePresentation> | null;
}): SalesPartnerSalesPageModel {
  const gate = resolveAppCommerceCheckoutGate(input?.env);
  const purchaseAllowed =
    SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION.purchaseUi.mayClaimPurchasableBeforePaymentIntegration;

  const licenseFromCore = input?.license?.source === "core";
  const license: SalesPartnerLicensePresentation = licenseFromCore
    ? {
        active: Boolean(input?.license?.active),
        levelKey: input?.license?.levelKey ?? null,
        maxActiveSellers:
          typeof input?.license?.maxActiveSellers === "number"
            ? input.license.maxActiveSellers
            : null,
        activeSellers:
          typeof input?.license?.activeSellers === "number"
            ? input.license.activeSellers
            : null,
        upgradeAvailable: Boolean(input?.license?.upgradeAvailable),
        source: "core",
      }
    : {
        active: false,
        levelKey: null,
        maxActiveSellers: null,
        activeSellers: null,
        upgradeAvailable: false,
        source: "unavailable",
      };

  return {
    productKey: SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
    route: SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
    marketplaceHref: "/app/store",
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
    heroLogoSrc: WORKSPACE_PRODUCT_HEROES.sales_partner.logoSrc,
    license,
    sameFeaturesCapacityDiffers: true,
    vatNoteKey: "ex_vat_monthly",
  };
}
