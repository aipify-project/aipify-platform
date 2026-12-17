/**
 * Seller "My sales products" — compact four-column list contract for Agent 2/7.
 * Columns: Name | Price | Commission | Link. Core-driven; no hardcoded catalog.
 */

import {
  buildCspPublicLinkPath,
  isCspLinkCode,
} from "@/lib/certified-sales-partner/attribution-policy";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog/types";
import {
  SELLER_COMPANY_NAV_AIPIFY_ID,
  type SellerCompanyNavTab,
  sellerProductMatchesCompanyNav,
} from "./seller-company-nav";
import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { previewProductCommission } from "./product-commission-register";

export type SellerCommissionDisplayStatus = "missing" | "zero" | "configured";

export type SellerProductAvailabilityStatus =
  | "active_for_seller_sales"
  | "not_enabled_for_seller_sales"
  | "certification_required"
  | "checkout_unavailable"
  | "data_unavailable"
  | "variants_unavailable";

export type SellerSalesProductRow = {
  productId: string;
  /** Canonical product_key (family) for grouping and detail deep-links. */
  productKey: string;
  /** Owning company scope — `aipify` or merchant company id. */
  companyId: string;
  name: string;
  thumbnailUrl: string | null;
  /** Approved Core sales description — null when missing (never invent). */
  approvedSalesDescription: string | null;
  /** Null when Core has no reference price — never invent or dash-placeholder. */
  referencePriceLabel: string | null;
  /** Empty when commission is not configured — UI shows localized unavailable. */
  commissionLabel: string;
  commissionConfigured: boolean;
  /** Distinguishes configured 0 from missing Core commission configuration. */
  commissionStatus: SellerCommissionDisplayStatus;
  /**
   * Only when Core commission is configured — never the draft default
   * `first_confirmed_payment` alone.
   */
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"] | null;
  /** Billing interval parsed from productId `key::variant::interval` when present. */
  billingInterval: "month" | "year" | "one_time" | null;
  variantKey: string | null;
  /** Authoritative Core variant sort order (lower first). */
  sortOrder: number;
  productLinkPath: string;
  canPromote: boolean;
  availabilityStatus: SellerProductAvailabilityStatus;
};

/** Stable family order for seller compact catalog headings. */
export const SELLER_CATALOG_FAMILY_ORDER: readonly string[] = [
  "kompis_web",
  "website_kompis",
  "kompis_bedrift",
  "sales_partner",
  "sales_partner_commercial",
  "design_pack",
  "aipify_design_pack",
  "aipify_booking",
  "aipify_rental",
  "aipify_storage",
  "faq_space_pack",
  "product_space_pack",
  "kompis_web_extra_domain",
  "extra_domain",
  "kompis_bedrift_extra_employee",
  "extra_employee",
] as const;

export function sellerCatalogFamilySortKey(productKey: string): number {
  const idx = SELLER_CATALOG_FAMILY_ORDER.indexOf(productKey);
  return idx >= 0 ? idx : 900 + productKey.charCodeAt(0);
}

/**
 * Canonical family heading from registry locale copy — never first variant name.
 */
export function resolveSellerFamilyTitle(
  productKey: string,
  locale: string,
): string {
  const entry = CANONICAL_PRODUCT_REGISTRY.find((row) => row.productKey === productKey);
  if (!entry) {
    return productKey.replace(/_/g, " ");
  }
  const code = (locale.split("-")[0] ?? "en") as ProductCatalogLocaleCode;
  const localized = entry.copy[code]?.title?.trim();
  if (localized) return localized;
  const fallback = entry.copy.en?.title?.trim() || entry.copy.no?.title?.trim();
  return fallback || productKey.replace(/_/g, " ");
}

function parseBillingInterval(productId: string): "month" | "year" | "one_time" | null {
  const parts = productId.split("::");
  const last = parts[parts.length - 1];
  if (last === "month" || last === "year" || last === "one_time") return last;
  return null;
}

function parseVariantKey(productId: string): string | null {
  const parts = productId.split("::");
  if (parts.length >= 3) return parts[1] ?? null;
  return null;
}

/** Prefer Core/draft media; otherwise canonical registry visual — never invent URLs. */
export function resolveSellerCanonicalThumbnail(
  productKey: string,
  draftImageUrl: string | null | undefined,
): string | null {
  const fromDraft = draftImageUrl?.trim() || null;
  if (fromDraft) return fromDraft;
  const entry = CANONICAL_PRODUCT_REGISTRY.find((row) => row.productKey === productKey);
  return entry?.logoSrc?.trim() || entry?.heroImagePath?.trim() || null;
}

function resolveCommissionStatus(
  draft: ProductCommissionRegisterDraft,
): SellerCommissionDisplayStatus {
  if (draft.mode === "percent" && draft.percentRate != null && Number.isFinite(draft.percentRate)) {
    return draft.percentRate === 0 ? "zero" : "configured";
  }
  if (draft.mode === "fixed" && draft.fixedAmountMajor != null && Number.isFinite(draft.fixedAmountMajor)) {
    return draft.fixedAmountMajor === 0 ? "zero" : "configured";
  }
  return "missing";
}

/** Seller-facing commission terms — understandable language, never invent amounts. */
export function formatSellerFacingCommissionLabel(input: {
  mode: ProductCommissionRegisterDraft["mode"];
  fixedAmountMajor: number | null;
  percentRate: number | null;
  currency: string;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"];
  locale?: string;
}): string {
  const trigger =
    input.earningTrigger === "second_distinct_paid_period"
      ? "one-time, after second payment"
      : input.earningTrigger === "every_qualifying_payment"
        ? "recurring"
        : "one-time, after first payment";

  if (input.mode === "fixed" && input.fixedAmountMajor != null) {
    if (input.fixedAmountMajor === 0) return "No commission";
    return `${input.fixedAmountMajor} ${input.currency} — ${trigger}`;
  }
  if (input.mode === "percent" && input.percentRate != null) {
    if (input.percentRate === 0) return "No commission";
    return `${input.percentRate}% — ${trigger}`;
  }
  return "Commission not configured";
}

export type SellerSalesProductInput = {
  id: string;
  draft: ProductCommissionRegisterDraft;
  companyId?: string;
  sortOrder?: number;
  /** When true, Core confirmed a commission rule for this slot (not draft defaults). */
  commissionAuthoritative?: boolean;
  /** When true, earningTrigger came from Core — safe to display. */
  earningTriggerAuthoritative?: boolean;
  availabilityStatus?: SellerProductAvailabilityStatus;
};

export type SellerSalesProductsModel = {
  generalReferralReady: boolean;
  generalReferralToken: string | null;
  trackingReady: boolean;
  unavailableReason: "no_published_products" | "integration_unverified" | "seller_inactive" | null;
  /** Compact list columns: Name · Price · Commission · Link · Actions */
  columns: readonly ["name", "price", "commission", "link", "actions"];
  rows: SellerSalesProductRow[];
};

export function buildSellerSalesProductsModel(input: {
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  /** Core channel_origin for the issued link — defaults to referral_link. */
  referralChannel?: string | null;
  products: SellerSalesProductInput[];
  /** When set, overrides canPromote after token check (certification / publication gates). */
  promoteAllowedByProductKey?: Record<string, boolean>;
  /** When false, strip commission labels even if Core slots exist (unauthorized viewer). */
  commissionVisible?: boolean;
}): SellerSalesProductsModel {
  const columns = ["name", "price", "commission", "link", "actions"] as const;
  const commissionVisible = input.commissionVisible !== false;

  if (!input.sellerActive) {
    return {
      generalReferralReady: false,
      generalReferralToken: null,
      trackingReady: false,
      unavailableReason: "seller_inactive",
      columns,
      rows: [],
    };
  }

  const published = input.products.filter((p) => p.draft.publicationStatus === "published");
  if (published.length === 0) {
    return {
      generalReferralReady: Boolean(input.generalReferralToken),
      generalReferralToken: input.generalReferralToken,
      trackingReady: input.trackingReady,
      unavailableReason: "no_published_products",
      columns,
      rows: [],
    };
  }

  const rows: SellerSalesProductRow[] = published.map((p) => {
    const preview = previewProductCommission(p.draft);
    void preview;
    const commissionStatus = commissionVisible
      ? resolveCommissionStatus(p.draft)
      : "missing";
    const commissionLabel =
      !commissionVisible || commissionStatus === "missing"
        ? null
        : formatSellerFacingCommissionLabel({
            mode: p.draft.mode,
            fixedAmountMajor: p.draft.fixedAmountMajor,
            percentRate: p.draft.percentRate,
            currency: p.draft.currency,
            earningTrigger: p.draft.earningTrigger,
          });
    const ref =
      p.draft.referencePriceMajor != null
        ? `${p.draft.referencePriceMajor} ${p.draft.currency}`
        : null;
    const token = input.generalReferralToken?.trim() || null;
    const productKey = p.id.includes("::") ? p.id.split("::")[0] ?? p.id : p.id;
    const variantKey = parseVariantKey(p.id);
    const billingInterval = parseBillingInterval(p.id);
    const certOk =
      input.promoteAllowedByProductKey == null
        ? true
        : Boolean(input.promoteAllowedByProductKey[productKey]);
    const channel = (input.referralChannel ?? "referral_link").trim() || "referral_link";
    let productLinkPath = "";
    if (token && certOk && isCspLinkCode(token)) {
      productLinkPath =
        buildCspPublicLinkPath({
          code: token,
          productKey,
          channel,
          variantKey: variantKey ?? undefined,
          billingInterval: billingInterval ?? undefined,
        }) ?? "";
    } else if (token && certOk) {
      // Non-CSP tokens (if Core ever returns another verified shape) keep /r/ share form.
      const qs = new URLSearchParams();
      if (variantKey) qs.set("variant", variantKey);
      if (billingInterval) qs.set("interval", billingInterval);
      const q = qs.toString();
      productLinkPath = `/r/${token}/p/${encodeURIComponent(productKey)}${q ? `?${q}` : ""}`;
    }

    let availabilityStatus: SellerProductAvailabilityStatus =
      p.availabilityStatus ?? "active_for_seller_sales";
    if (p.availabilityStatus == null) {
      if (!certOk) availabilityStatus = "certification_required";
      else if (!productLinkPath && token) availabilityStatus = "not_enabled_for_seller_sales";
      else if (!token) availabilityStatus = "not_enabled_for_seller_sales";
    }

    const earningTrigger =
      commissionVisible &&
      commissionStatus !== "missing" &&
      p.earningTriggerAuthoritative === true
        ? p.draft.earningTrigger
        : null;

    return {
      productId: p.id,
      productKey,
      companyId: p.companyId?.trim() || SELLER_COMPANY_NAV_AIPIFY_ID,
      name: p.draft.productName,
      thumbnailUrl: resolveSellerCanonicalThumbnail(productKey, p.draft.imageUrl),
      approvedSalesDescription: p.draft.shortDescription?.trim() || null,
      referencePriceLabel: ref,
      commissionLabel: commissionLabel ?? "",
      commissionConfigured: commissionStatus !== "missing",
      commissionStatus,
      earningTrigger,
      billingInterval,
      variantKey,
      sortOrder: Number.isFinite(p.sortOrder) ? Number(p.sortOrder) : 0,
      productLinkPath,
      canPromote: Boolean(productLinkPath) && availabilityStatus === "active_for_seller_sales",
      availabilityStatus,
    };
  });

  rows.sort((a, b) => {
    const fa = sellerCatalogFamilySortKey(a.productKey);
    const fb = sellerCatalogFamilySortKey(b.productKey);
    if (fa !== fb) return fa - fb;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });

  return {
    generalReferralReady: Boolean(input.generalReferralToken),
    generalReferralToken: input.generalReferralToken,
    trackingReady: input.trackingReady,
    unavailableReason: input.trackingReady ? null : "integration_unverified",
    columns,
    rows,
  };
}

export function filterSellerSalesRowsByCompanyNav(
  rows: readonly SellerSalesProductRow[],
  tab: SellerCompanyNavTab,
): SellerSalesProductRow[] {
  return rows.filter((row) => sellerProductMatchesCompanyNav(row.companyId, tab));
}
