/**
 * Shared seller company/program display scope.
 * Read-union "all" is never an implicit create, publish, email, or signature scope.
 */

import {
  SELLER_COMPANY_NAV_AIPIFY_ID,
  type SellerAuthorizedCompany,
} from "./seller-company-nav";

export const SELLER_COMPANY_SCOPE_QUERY = "company";

export function sellerHasMerchantCompanies(
  companies: readonly SellerAuthorizedCompany[],
): boolean {
  return companies.some(
    (company) =>
      Boolean(company.companyId) && company.companyId !== SELLER_COMPANY_NAV_AIPIFY_ID,
  );
}

export function defaultSellerCompanyScope(
  companies: readonly SellerAuthorizedCompany[],
): string {
  return sellerHasMerchantCompanies(companies) ? "all" : SELLER_COMPANY_NAV_AIPIFY_ID;
}

export function resolveSellerCompanyScope(
  raw: string | null | undefined,
  companies: readonly SellerAuthorizedCompany[],
): string {
  const fallback = defaultSellerCompanyScope(companies);
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return fallback;
  if (value === "all") {
    return sellerHasMerchantCompanies(companies) ? "all" : SELLER_COMPANY_NAV_AIPIFY_ID;
  }
  if (value === SELLER_COMPANY_NAV_AIPIFY_ID) return SELLER_COMPANY_NAV_AIPIFY_ID;
  if (companies.some((company) => company.companyId === value)) return value;
  return fallback;
}

export function sellerCompanyInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function sellerCompanyProgramHint(
  company: SellerAuthorizedCompany,
  companies: readonly SellerAuthorizedCompany[],
): string | null {
  const sameCompany = companies.filter((row) => row.companyId === company.companyId);
  if (sameCompany.length < 2) return null;
  return company.displayName;
}

export function withSellerCompanyScopeQuery(
  href: string,
  companyId: string,
): string {
  const [path, existing] = href.split("?");
  const params = new URLSearchParams(existing ?? "");
  params.set(SELLER_COMPANY_SCOPE_QUERY, companyId);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
