/**
 * Post-license Sales Partner onboarding checklist — presentation only until Core writers open.
 * Never invent completion; steps stay pending without authenticated Core license truth.
 */

import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
} from "./constants";
import { salesPartnerBrandingCoreStatus } from "./branding-core";

export const SALES_PARTNER_ONBOARDING_STEP_IDS = [
  "company_profile",
  "logo",
  "program_name",
  "support_contact",
  "program_language",
  "products",
  "commission_rules",
  "seller_invitation",
  "marketing_materials",
] as const;

export type SalesPartnerOnboardingStepId = (typeof SALES_PARTNER_ONBOARDING_STEP_IDS)[number];

export type SalesPartnerOnboardingStepStatus = "pending" | "blocked" | "unavailable";

export type SalesPartnerOnboardingStep = {
  id: SalesPartnerOnboardingStepId;
  status: SalesPartnerOnboardingStepStatus;
  href: string | null;
};

export type SalesPartnerOnboardingModel = {
  route: typeof SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE;
  licenseActive: false;
  steps: SalesPartnerOnboardingStep[];
  brandingWrites: ReturnType<typeof salesPartnerBrandingCoreStatus>;
  emptyReason: "license_not_verified";
};

export function buildSalesPartnerOnboardingModel(): SalesPartnerOnboardingModel {
  const branding = salesPartnerBrandingCoreStatus();
  const steps: SalesPartnerOnboardingStep[] = SALES_PARTNER_ONBOARDING_STEP_IDS.map((id) => {
    if (id === "company_profile" || id === "logo" || id === "program_name" || id === "support_contact") {
      return {
        id,
        // Writers remain closed — never invent "completed" without Core truth.
        status: "blocked" satisfies SalesPartnerOnboardingStepStatus,
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      };
    }
    if (id === "program_language") {
      return {
        id,
        status: "blocked",
        href: SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
      };
    }
    if (id === "seller_invitation" || id === "products" || id === "commission_rules") {
      return { id, status: "unavailable", href: null };
    }
    if (id === "marketing_materials") {
      return {
        id,
        status: "unavailable",
        href: null,
      };
    }
    return { id, status: "unavailable", href: SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE };
  });

  return {
    route: SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
    licenseActive: false,
    steps,
    brandingWrites: branding,
    emptyReason: "license_not_verified",
  };
}
