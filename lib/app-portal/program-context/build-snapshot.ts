import type {
  AppAuthorizedProgram,
  AppProgramContextSnapshot,
  AppProgramEntitlementState,
  AppProgramRole,
} from "./types";
import {
  GROWTH_PARTNERS_MODULE_HREF,
  SALES_PARTNER_COMMERCIAL_MODULE_HREF,
} from "./types";
import { preferredSalesPartnerSurface } from "./select";

function roleList(roles: AppProgramRole[] | undefined): AppProgramRole[] {
  if (!roles || roles.length === 0) return ["unknown"];
  return roles;
}

export function buildGrowthPartnersProgram(input: {
  authorized: boolean;
  displayName?: string | null;
  logoUrl?: string | null;
  roles?: AppProgramRole[];
}): AppAuthorizedProgram | null {
  if (!input.authorized) return null;
  return {
    programRef: "growth_partners:aipify",
    programType: "growth_partners",
    entitlementState: "licensed_active",
    roles: roleList(input.roles),
    displayName: input.displayName?.trim() || "Growth Partners",
    logoUrl: input.logoUrl?.trim() || null,
    moduleHref: GROWTH_PARTNERS_MODULE_HREF,
    selectable: true,
  };
}

export function buildSalesPartnerCommercialProgram(input: {
  organizationId: string;
  mayOperate: boolean;
  ready: boolean;
  programId: string | null;
  displayName?: string | null;
  logoUrl?: string | null;
  roles?: AppProgramRole[];
}): AppAuthorizedProgram | null {
  if (!input.ready) {
    return {
      programRef: `sales_partner_commercial:${input.organizationId}`,
      programType: "sales_partner_commercial",
      entitlementState: "unavailable",
      roles: roleList(input.roles),
      displayName: input.displayName?.trim() || null,
      logoUrl: input.logoUrl?.trim() || null,
      moduleHref: SALES_PARTNER_COMMERCIAL_MODULE_HREF,
      selectable: false,
    };
  }
  const state: AppProgramEntitlementState = input.mayOperate
    ? "licensed_active"
    : "not_licensed";
  if (!input.mayOperate) return null;
  return {
    programRef: input.programId
      ? `sales_partner_commercial:${input.programId}`
      : `sales_partner_commercial:${input.organizationId}`,
    programType: "sales_partner_commercial",
    entitlementState: state,
    roles: roleList(input.roles),
    displayName: input.displayName?.trim() || null,
    logoUrl: input.logoUrl?.trim() || null,
    moduleHref: SALES_PARTNER_COMMERCIAL_MODULE_HREF,
    selectable: true,
  };
}

export function buildAppProgramContextSnapshot(input: {
  organizationId: string | null;
  programs: AppAuthorizedProgram[];
}): AppProgramContextSnapshot {
  const programs = input.programs.filter(Boolean);
  return {
    organizationId: input.organizationId,
    programs,
    preferredSalesPartnerSurface: preferredSalesPartnerSurface(programs),
  };
}
