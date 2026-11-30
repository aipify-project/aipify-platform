/**
 * Production branding E2E testwrite contract.
 * Token: YES_AGENT4_V18_PRODUCTION_BRANDING_E2E_TESTWRITE
 * Prerequisite Core correction (separate YES): YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR
 * Scope (exact): one harmless primaryColor toggle + Core read-after-write + restore original.
 * Never invent tenant, license, or auth session.
 */

import { evaluateCommercialEntitlement } from "./entitlement-contract";

export const BRANDING_E2E_TESTWRITE_TOKEN =
  "YES_AGENT4_V18_PRODUCTION_BRANDING_E2E_TESTWRITE" as const;

export const BRANDING_E2E_ASSERT_LICENSE_SOR_TOKEN =
  "YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR" as const;

export const BRANDING_E2E_SCOPE = {
  environment: "production" as const,
  projectRef: "qbcqoixhrvhnuwphefvw",
  programKey: "tenant_commercial" as const,
  field: "primaryColor" as const,
  /** Harmless alternate — must restore to before-value after proof. */
  testPrimaryColor: "#6366F1",
  requires: [
    "writes_enabled=true",
    "SALES_PARTNER_BRANDING_WRITES_ACTIVATED=true",
    "branding assert uses license SoR (not module alone)",
    "authenticated owner/admin session",
    "active sales_partner_program_licenses + programs for tenant",
    "CSP plane denied for CSP-only actors",
  ] as const,
  forbidden: [
    "auth bypass / forged jwt",
    "service_role upsert without auth.uid",
    "seed license or program",
    "seed tenant_modules to bypass SoR",
    "change logo/company name without named field YES",
    "leave test value unrestored",
  ] as const,
} as const;

export type BrandingE2EReadiness =
  | {
      ready: false;
      status: "E2E_BLOCKED";
      reason:
        | "missing_commercial_license"
        | "missing_commercial_program"
        | "missing_authorized_session"
        | "gate_or_writer_off"
        | "scope_incomplete"
        | "module_alone_insufficient"
        | "assert_still_module_gated";
      evidence: Record<string, string | number | boolean | null>;
    }
  | {
      ready: true;
      status: "E2E_READY";
      ownerOrganizationIdHash: string;
      beforePrimaryColor: string;
      plan: typeof BRANDING_E2E_SCOPE;
    };

export function evaluateBrandingE2EReadiness(input: {
  writesEnabled: boolean;
  appWriterActivated: boolean;
  /** Optional projection — never required once license SoR assert is applied. */
  commercialModuleOnCount: number;
  commercialProgramCount: number;
  commercialLicenseCount: number;
  hasAuthorizedOwnerSession: boolean;
  /** Production assert still uses is_tenant_module_enabled alone. */
  brandingAssertUsesModuleGate?: boolean;
  beforePrimaryColor?: string | null;
}): BrandingE2EReadiness {
  if (!input.writesEnabled || !input.appWriterActivated) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "gate_or_writer_off",
      evidence: {
        writesEnabled: input.writesEnabled,
        appWriterActivated: input.appWriterActivated,
      },
    };
  }

  const entitlement = evaluateCommercialEntitlement({
    activeCommercialProgramCount: input.commercialProgramCount,
    activeCommercialLicenseCount: input.commercialLicenseCount,
    tenantModuleEnabledLicensedCount: input.commercialModuleOnCount,
  });

  if (!entitlement.operational) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: entitlement.reason,
      evidence: {
        commercialModuleOnCount: input.commercialModuleOnCount,
        commercialLicenseCount: input.commercialLicenseCount,
        commercialProgramCount: input.commercialProgramCount,
      },
    };
  }

  if (input.brandingAssertUsesModuleGate === true) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "assert_still_module_gated",
      evidence: {
        commercialModuleOnCount: input.commercialModuleOnCount,
        needsToken: BRANDING_E2E_ASSERT_LICENSE_SOR_TOKEN,
      },
    };
  }

  if (!input.hasAuthorizedOwnerSession) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "missing_authorized_session",
      evidence: { hasAuthorizedOwnerSession: false },
    };
  }

  const before = (input.beforePrimaryColor ?? "").trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(before)) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "scope_incomplete",
      evidence: { beforePrimaryColor: before || null },
    };
  }

  return {
    ready: true,
    status: "E2E_READY",
    ownerOrganizationIdHash: "session_bound",
    beforePrimaryColor: before,
    plan: BRANDING_E2E_SCOPE,
  };
}

/**
 * No-row rollback (Production verified 2026-11-29: branding_rows=0 for paid tenant).
 * Original UI default primaryColor = #7C3AED (not persisted). After proof restore that
 * color via Save, then delete the branding row for owner_organization_id so Core returns
 * to zero rows (original state). Never leave #6366F1 persisted.
 */
export const BRANDING_E2E_NO_ROW_ROLLBACK = {
  originalPersisted: false,
  originalPrimaryColorDefault: "#7C3AED",
  testPrimaryColor: BRANDING_E2E_SCOPE.testPrimaryColor,
  restoreSteps: [
    "Save primaryColor back to #7C3AED",
    "Confirm GET primaryColor=#7C3AED",
    "DELETE sales_partner_program_branding for the paid owner_organization_id (owner SQL YES or Core admin path)",
    "Confirm branding_rows=0 and UI shows default #7C3AED with persisted=false",
  ],
} as const;

/** Owner click steps when browser automation is unavailable. */
export const BRANDING_E2E_OWNER_CLICK_STEPS = [
  "Sign in as the paid tenant owner/admin (no helper account).",
  "Open /app/sales-partner/settings?tab=recruitment",
  "Confirm current primary color is visible (Core GET). If no row: expect default #7C3AED and persisted=false.",
  "Change only primaryColor to #6366F1 and Save (Save must stay disabled while pending).",
  "Reload page — primaryColor must remain #6366F1 and persisted=true.",
  "Restore original primaryColor (#7C3AED) and Save + reload.",
  "If original was no row: delete branding row after restore so Core returns to branding_rows=0.",
  "Confirm audit row for upsert exists; no other branding fields changed.",
] as const;
