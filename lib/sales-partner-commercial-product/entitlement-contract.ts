/**
 * Sales Partner commercial entitlement invariant (V20).
 *
 * Authoritative SoR for paid tenant commercial access:
 *   sales_partner_program_licenses + sales_partner_programs (kind=tenant_commercial)
 * Activated by: activate_sales_partner_commercial_license_from_payment (Agent 1 / Stripe path)
 *
 * tenant_modules.sales_partner_commercial is a projection adapter materialised by
 * activate_sales_partner_commercial_license_from_payment (Agent 1 fulfillment).
 * Module row alone must NEVER grant commercial access or branding write.
 * Branding write assert uses license SoR on Staging and Production.
 * Stored program_key may be tenant_commercial (merchant writers) or
 * tenant_sales_partner_program (paid activation). Projection must match
 * kind=tenant_commercial and either stored key. Do not rename existing keys.
 * Missing module projection remains a fulfillment defect for adapters that
 * still read tenant_modules. Module row alone must never grant access.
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
  acceptedStoredProgramKeys: [
    "tenant_commercial",
    "tenant_sales_partner_program",
  ] as const,
  moduleProjectionMatchesKind: true,
  moduleProjectionMustNotRenameProgramKey: true,
  kind: "tenant_commercial" as const,
  moduleProjectionKey: "sales_partner_commercial" as const,
  moduleProjectionRole: "fulfillment_projection_required_for_legacy_branding_gate" as const,
  brandingAssertMustUse: "license_sor" as const,
  moduleAloneGrantsAccess: false,
  activationMustProjectModule: true,
  activateModuleProjectionSqlPath:
    "docs/platform/sql-candidates/sales_partner_activate_module_projection_v1.sql" as const,
  reconcileModuleProjectionSqlPath:
    "docs/platform/sql-candidates/sales_partner_reconcile_module_projection_existing_paid_v1.sql" as const,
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
