/**
 * Post-license Sales Partner onboarding checklist — suggestions only.
 * Never invent activation or seller accounts.
 */

import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
} from "./constants";
import { SALES_PARTNER_PRODUCT_ADMIN_ROUTE } from "./product-admin";

export type SalesPartnerOnboardingStepId =
  | "company_profile"
  | "logo"
  | "program_name"
  | "support"
  | "locales"
  | "products"
  | "commission"
  | "invite_sellers"
  | "marketing_materials"
  | "email_templates";

export type SalesPartnerOnboardingStepStatus =
  | "available"
  | "blocked_until_license"
  | "blocked_until_branding_writer"
  | "depends_agent";

export type SalesPartnerOnboardingStep = {
  id: SalesPartnerOnboardingStepId;
  status: SalesPartnerOnboardingStepStatus;
  href: string | null;
};

export type SalesPartnerOnboardingModel = {
  route: typeof SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE;
  licenseActive: boolean;
  /** Never true unless Core confirms active entitlement. */
  claimedComplete: false;
  steps: SalesPartnerOnboardingStep[];
};

export function buildSalesPartnerOnboardingModel(input?: {
  licenseActive?: boolean;
}): SalesPartnerOnboardingModel {
  const licenseActive = input?.licenseActive === true;
  const gate = (ready: SalesPartnerOnboardingStepStatus): SalesPartnerOnboardingStepStatus =>
    licenseActive ? ready : "blocked_until_license";

  return {
    route: SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
    licenseActive,
    claimedComplete: false,
    steps: [
      {
        id: "company_profile",
        status: gate("blocked_until_branding_writer"),
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      },
      {
        id: "logo",
        status: gate("blocked_until_branding_writer"),
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      },
      {
        id: "program_name",
        status: gate("blocked_until_branding_writer"),
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      },
      {
        id: "support",
        status: gate("blocked_until_branding_writer"),
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      },
      {
        id: "locales",
        status: gate("blocked_until_branding_writer"),
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      },
      {
        id: "products",
        status: gate("available"),
        href: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
      },
      {
        id: "commission",
        status: gate("available"),
        href: "/app/sales-partner/settings?tab=commission",
      },
      {
        id: "invite_sellers",
        status: gate("available"),
        href: "/app/sales-partner/sellers?tab=applications",
      },
      {
        id: "marketing_materials",
        status: gate("available"),
        href: "/app/sales-partner/marketing?tab=materials",
      },
      {
        id: "email_templates",
        status: gate("available"),
        href: SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
      },
    ],
  };
}
