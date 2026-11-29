/**
 * Sales Partner commercial entitlement invariant (V20).
 *
 * Authoritative SoR for paid tenant commercial access:
 *   sales_partner_program_licenses + sales_partner_programs (kind=tenant_commercial)
 * Activated by: activate_sales_partner_commercial_license_from_payment (Agent 1 / Stripe path)
 *
 * tenant_modules.sales_partner_commercial is an OPTIONAL menu/projection adapter only.
 * Module row alone must NEVER grant commercial access or branding write.
 * Branding write assert must require license SoR (not is_tenant_module_enabled alone).
 *
 * CSP Growth Partners remain on partner_identity — separate plane.
 */

export const SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR = {
  authoritativeTables: [
    "sales_partner_program_licenses",
    "sales_partner_programs",
  ] as const,
  activationRpc: "activate_sales_partner_commercial_license_from_payment" as const,
  licenseSnapshotRpc: "get_sales_partner_program_license_snapshot" as const,
  programKey: "tenant_sales_partner_program" as const,
  brandingProgramKey: "tenant_commercial" as const,
  kind: "tenant_commercial" as const,
  moduleProjectionKey: "sales_partner_commercial" as const,
  moduleProjectionRole: "optional_menu_adapter" as const,
  brandingAssertMustUse: "license_sor" as const,
  moduleAloneGrantsAccess: false,
} as const;

export type CommercialEntitlementEvidence = {
  activeCommercialProgramCount: number;
  activeCommercialLicenseCount: number;
  /** Optional projection — never sufficient alone. */
  tenantModuleEnabledLicensedCount: number;
};

export type CommercialEntitlementVerdict =
  | {
      operational: true;
      source: "license_sor";
      moduleProjectionPresent: boolean;
    }
  | {
      operational: false;
      reason:
        | "missing_commercial_license"
        | "missing_commercial_program"
        | "module_alone_insufficient";
      evidence: CommercialEntitlementEvidence;
    };

/**
 * Evaluate operational commercial entitlement from Core counts.
 * Module-only never returns operational=true.
 */
export function evaluateCommercialEntitlement(
  evidence: CommercialEntitlementEvidence,
): CommercialEntitlementVerdict {
  const moduleOnly =
    evidence.tenantModuleEnabledLicensedCount > 0 &&
    evidence.activeCommercialLicenseCount < 1;

  if (moduleOnly) {
    return {
      operational: false,
      reason: "module_alone_insufficient",
      evidence,
    };
  }

  if (evidence.activeCommercialLicenseCount < 1) {
    return {
      operational: false,
      reason: "missing_commercial_license",
      evidence,
    };
  }

  if (evidence.activeCommercialProgramCount < 1) {
    return {
      operational: false,
      reason: "missing_commercial_program",
      evidence,
    };
  }

  return {
    operational: true,
    source: "license_sor",
    moduleProjectionPresent: evidence.tenantModuleEnabledLicensedCount > 0,
  };
}

/** Acceptance matrix rows for local contract tests (no Production identities). */
export const COMMERCIAL_ENTITLEMENT_ACCEPTANCE_MATRIX = [
  {
    id: "paid_owner_admin",
    mayAccessBranding: true,
    notes: "active license + program + owner/admin session",
  },
  {
    id: "suspended_or_expired",
    mayAccessBranding: false,
    notes: "license status not operational",
  },
  {
    id: "unpaid",
    mayAccessBranding: false,
    notes: "no paid license row",
  },
  {
    id: "csp_only_partner",
    mayAccessBranding: false,
    notes: "csp_plane_denied on branding write",
  },
  {
    id: "ordinary_seller",
    mayAccessBranding: false,
    notes: "owner/admin role required",
  },
  {
    id: "anonymous",
    mayAccessBranding: false,
    notes: "auth.uid required",
  },
  {
    id: "cross_tenant",
    mayAccessBranding: false,
    notes: "server-resolved org only",
  },
  {
    id: "module_alone",
    mayAccessBranding: false,
    notes: "tenant_modules without license SoR is insufficient",
  },
] as const;
