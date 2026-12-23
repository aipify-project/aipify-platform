/**
 * Seller Panel horizontal company navigation — All / Aipify / Other companies.
 * Feature owner: CUSTOMER APP (Agent 7). Company rows come from authorized Core
 * relationships only — never hardcode merchant company names or invent logos.
 */

export const SELLER_COMPANY_NAV_AIPIFY_ID = "aipify" as const;

export type SellerCompanyNavTab =
  | { kind: "all" }
  | { kind: "aipify" }
  | { kind: "other"; companyId: string };

export type SellerAuthorizedCompany = {
  /** Stable Core company / organization id. */
  companyId: string;
  /** Real authorized company display name from Core. */
  displayName: string;
  /** Approved logo URL from Core — null when none. */
  logoUrl: string | null;
  /** Company-scoped personal referral code when Core issued one. */
  referralToken: string | null;
  referralChannel: string | null;
  /** Core program id for membership-scoped seller messages. */
  programId?: string | null;
  membershipId?: string | null;
  /** Core membership status when returned. Missing status is treated as active. */
  membershipStatus?: string | null;
};

export type SellerCompanyNavModel = {
  /** Permanent tabs — Aipify is always present. */
  tabs: ReadonlyArray<"all" | "aipify" | "other">;
  /** Dynamic authorized merchant companies (may be empty). */
  otherCompanies: SellerAuthorizedCompany[];
  /** When true, Other companies uses a searchable selector instead of inline chips. */
  useSearchableCompanySelector: boolean;
};

/** Switch to searchable selector once many companies would overflow a tab strip. */
export const SELLER_COMPANY_NAV_SEARCH_THRESHOLD = 6;

export function buildSellerCompanyNavModel(
  otherCompanies: readonly SellerAuthorizedCompany[],
): SellerCompanyNavModel {
  const cleaned = otherCompanies
    .filter((c) => typeof c.companyId === "string" && c.companyId.trim().length > 0)
    .filter((c) => c.companyId.trim().toLowerCase() !== SELLER_COMPANY_NAV_AIPIFY_ID)
    .map((c) => ({
      companyId: c.companyId.trim(),
      displayName: c.displayName.trim() || c.companyId.trim(),
      logoUrl: c.logoUrl?.trim() || null,
      referralToken: c.referralToken?.trim() || null,
      referralChannel: c.referralChannel?.trim() || null,
    }));

  return {
    tabs: ["all", "aipify", "other"],
    otherCompanies: cleaned,
    useSearchableCompanySelector: cleaned.length >= SELLER_COMPANY_NAV_SEARCH_THRESHOLD,
  };
}

export function isSellerCompanyNavTabEqual(
  a: SellerCompanyNavTab,
  b: SellerCompanyNavTab,
): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "other" && b.kind === "other") return a.companyId === b.companyId;
  return true;
}

/**
 * Filter product groups for the selected nav tab.
 * `companyId` on rows: `aipify` for Aipify catalog, otherwise merchant company id.
 */
export function sellerProductMatchesCompanyNav(
  productCompanyId: string,
  tab: SellerCompanyNavTab,
): boolean {
  if (tab.kind === "all") return true;
  if (tab.kind === "aipify") return productCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID;
  return productCompanyId === tab.companyId;
}
