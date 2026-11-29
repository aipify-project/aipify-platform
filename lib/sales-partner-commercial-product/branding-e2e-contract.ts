/**
 * Production branding E2E testwrite contract.
 * Token: YES_AGENT4_V18_PRODUCTION_BRANDING_E2E_TESTWRITE
 * Scope (exact): one harmless primaryColor toggle + Core read-after-write + restore original.
 * Never invent tenant, license, or auth session.
 */

export const BRANDING_E2E_TESTWRITE_TOKEN =
  "YES_AGENT4_V18_PRODUCTION_BRANDING_E2E_TESTWRITE" as const;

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
    "authenticated owner/admin session",
    "active sales_partner_commercial license for tenant",
    "active tenant_commercial program",
    "CSP plane denied for CSP-only actors",
  ] as const,
  forbidden: [
    "auth bypass / forged jwt",
    "service_role upsert without auth.uid",
    "seed license or program",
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
        | "scope_incomplete";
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
  commercialModuleOnCount: number;
  commercialProgramCount: number;
  commercialLicenseCount: number;
  hasAuthorizedOwnerSession: boolean;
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
  if (input.commercialModuleOnCount < 1 || input.commercialLicenseCount < 1) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "missing_commercial_license",
      evidence: {
        commercialModuleOnCount: input.commercialModuleOnCount,
        commercialLicenseCount: input.commercialLicenseCount,
      },
    };
  }
  if (input.commercialProgramCount < 1) {
    return {
      ready: false,
      status: "E2E_BLOCKED",
      reason: "missing_commercial_program",
      evidence: { commercialProgramCount: input.commercialProgramCount },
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
