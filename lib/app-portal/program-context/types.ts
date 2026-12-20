/**
 * Shared APP ↔ Agent 4 program context contract.
 * Agent 2 owns module entry, navigation container, and this plumbing.
 * Agent 4 owns seller module content under tenant Sales Partner routes.
 * Growth Partners (Aipify-owned CSP) remains a separate program — never conflated.
 */

export type AppProgramType = "growth_partners" | "sales_partner_commercial";

export type AppProgramEntitlementState =
  | "licensed_active"
  | "licensed_inactive"
  | "not_licensed"
  | "unavailable";

export type AppProgramRole =
  | "owner"
  | "admin"
  | "seller"
  | "member"
  | "unknown";

/**
 * One authorized program the signed-in user may open.
 * Server-validated only — never trust client-supplied program ids as authority.
 */
export type AppAuthorizedProgram = {
  /** Stable reference for switcher / cookies — not a secret. */
  programRef: string;
  programType: AppProgramType;
  entitlementState: AppProgramEntitlementState;
  /** Roles verified for this program in the current organization. */
  roles: AppProgramRole[];
  displayName: string | null;
  logoUrl: string | null;
  /** Canonical module entry route for APP shell. */
  moduleHref: string;
  /** True when this program may be selected as the active APP context. */
  selectable: boolean;
};

export type AppProgramContextSnapshot = {
  organizationId: string | null;
  /** Programs the user may access (0..n). Dual membership is allowed. */
  programs: AppAuthorizedProgram[];
  /**
   * Preferred program for /app/sales-partner/* surfaces.
   * Prefer tenant commercial when operational; otherwise Growth Partners CSP.
   */
  preferredSalesPartnerSurface: AppProgramType | null;
};

export const GROWTH_PARTNERS_MODULE_HREF = "/app/sales-partner" as const;
/** Legacy Growth Partners bookmark. Still selects the personal seller program. */
export const GROWTH_PARTNERS_LEGACY_MODULE_HREF = "/partners" as const;
export const SALES_PARTNER_COMMERCIAL_MODULE_HREF = "/app/sales-partner" as const;

export const APP_PROGRAM_CONTEXT_CONTRACT_VERSION = "1.0.0" as const;
