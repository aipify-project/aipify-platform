import type { AppAuthorizedProgram, AppProgramType } from "./types";
import {
  GROWTH_PARTNERS_LEGACY_MODULE_HREF,
  SALES_PARTNER_COMMERCIAL_MODULE_HREF,
} from "./types";

/**
 * Prefer tenant commercial for APP sales-partner hosts when both programs exist.
 * CSP /partners routes keep Growth Partners. Never invent access.
 */
export function preferredSalesPartnerSurface(
  programs: AppAuthorizedProgram[],
): AppProgramType | null {
  const commercial = programs.find(
    (p) =>
      p.programType === "sales_partner_commercial" &&
      p.entitlementState === "licensed_active" &&
      p.selectable,
  );
  if (commercial) return "sales_partner_commercial";

  const growth = programs.find(
    (p) =>
      p.programType === "growth_partners" &&
      p.entitlementState === "licensed_active" &&
      p.selectable,
  );
  if (growth) return "growth_partners";
  return null;
}

/**
 * Route → program selection for APP shell (not organization switch).
 * /app/sales-partner/* → commercial when licensed, else growth only if no commercial.
 * /partners* → growth partners when authorized.
 */
export function selectProgramTypeForPathname(
  pathname: string,
  programs: AppAuthorizedProgram[],
): AppProgramType | null {
  const path = pathname.trim().toLowerCase();
  if (
    path === GROWTH_PARTNERS_LEGACY_MODULE_HREF ||
    path.startsWith(`${GROWTH_PARTNERS_LEGACY_MODULE_HREF}/`)
  ) {
    const growth = programs.find(
      (p) => p.programType === "growth_partners" && p.selectable,
    );
    return growth ? "growth_partners" : null;
  }
  if (
    path === SALES_PARTNER_COMMERCIAL_MODULE_HREF ||
    path.startsWith(`${SALES_PARTNER_COMMERCIAL_MODULE_HREF}/`) ||
    path.startsWith("/app/settings/sales-partner")
  ) {
    return preferredSalesPartnerSurface(programs);
  }
  return preferredSalesPartnerSurface(programs);
}

export function hasDualSalesPrograms(programs: AppAuthorizedProgram[]): boolean {
  const growth = programs.some(
    (p) => p.programType === "growth_partners" && p.selectable,
  );
  const commercial = programs.some(
    (p) => p.programType === "sales_partner_commercial" && p.selectable,
  );
  return growth && commercial;
}
