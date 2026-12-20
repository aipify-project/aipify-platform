/**
 * Shared seller catalog result types. Kept in a leaf module so catalog load
 * and the public-seller overlay do not form a circular import.
 */
import type { SellerAipifyLifecycleState } from "./seller-aipify-lifecycle";
import type { SellerSalesProductInput } from "./seller-sales-products";

export type SellerCatalogProjectionNotice = {
  productKey: string;
  reason:
    | "variants_read_failed"
    | "no_active_variants"
    | "not_sale_published"
    | "seller_not_eligible";
};

export type SellerAipifyCatalogLoadResult = {
  coreReady: boolean;
  /** Partner status allows sales-link issuance (approved / active / certified). */
  sellerActive: boolean;
  partnerStatus: string | null;
  aipifyLifecycle: SellerAipifyLifecycleState;
  /**
   * Core-issued attribution code from `csp_get_partner_overview.links`
   * (`csp-` + 12 hex). Never invented. Null when Core has no active code.
   */
  generalReferralToken: string | null;
  /** Channel origin for the selected Core link — used when building public paths. */
  referralChannel: string | null;
  /** Growth public sellers copy `/p/{slug}/{product}`; CSP sellers keep `csp-` codes. */
  referralPathStyle?: "csp" | "growth" | "merchant";
  cspStatus?: string | null;
  /** productKey → certification + publication + public destination gates. */
  promoteAllowedByProductKey: Record<string, boolean>;
  /** productKey → raw Core certification status for family-level course CTA. */
  certificationStatusByProductKey: Record<string, string | null>;
  products: SellerSalesProductInput[];
  notices: SellerCatalogProjectionNotice[];
  notice: string | null;
};
