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

/** Owner click steps when browser automation is unavailable. */
export const BRANDING_E2E_OWNER_CLICK_STEPS = [
  "Sign in as the paid tenant owner/admin (no helper account).",
  "Open /app/settings/sales-partner/branding",
  "Confirm current primary color is visible (Core GET).",
  "Change only primaryColor to #6366F1 and Save.",
  "Reload page — primaryColor must remain #6366F1.",
  "Restore original primaryColor and Save + reload.",
  "Confirm audit row for upsert exists; no other branding fields changed.",
] as const;
