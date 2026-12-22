/**
 * Seller "My sales products" — compact four-column list contract for Agent 2/7.
 * Columns: Name | Price | Commission | Link. Core-driven; no hardcoded catalog.
 */

import {
  buildCspPublicLinkPath,
  isCspLinkCode,
} from "@/lib/certified-sales-partner/attribution-policy";
import { cspProductDisplayNameForLocale } from "@/lib/certified-sales-partner/product-catalog-display";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { sellerRegisterProductDisplayName } from "@/lib/marketing-materials/product-names";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog/types";
import {
  SELLER_COMPANY_NAV_AIPIFY_ID,
  type SellerCompanyNavTab,
  sellerProductMatchesCompanyNav,
} from "./seller-company-nav";
import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { previewProductCommission } from "./product-commission-register";

function formatSellerFacingAmount(
  value: number,
  locale: string | undefined,
  options: Intl.NumberFormatOptions,
): string {
  const code = matchCustomerActiveLocale(locale);
  if (!code) {
    if (options.style === "percent") return `${value}%`;
    const currency = typeof options.currency === "string" ? options.currency : "";
    return currency ? `${value} ${currency}` : String(value);
  }
  try {
    return new Intl.NumberFormat(code, options).format(
      options.style === "percent" ? value / 100 : value,
    );
  } catch {
    if (options.style === "percent") return `${value}%`;
    const currency = typeof options.currency === "string" ? options.currency : "";
    return currency ? `${value} ${currency}` : String(value);
  }
}

export type SellerCommissionDisplayStatus = "missing" | "zero" | "configured";

export type SellerProductAvailabilityStatus =
  | "active_for_seller_sales"
  | "not_enabled_for_seller_sales"
  | "certification_required"
  | "commission_not_configured"
  | "checkout_unavailable"
  | "data_unavailable"
  | "variants_unavailable";

export type SellerPromoteBlockReason =
  | "not_certified"
  | "commission_missing"
  | "not_enabled"
  | "no_token"
  | "checkout_unavailable"
  | null;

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
  /**
   * Bold amount/percent only when configured — never long English trigger prose.
   * Empty when commission is not configured — UI shows localized unavailable.
   */
  commissionLabel: string;
  /** Short frequency cue for UI under the amount (localized by panel). */
  commissionFrequencyKey: "one_time" | "recurring" | null;
  commissionConfigured: boolean;
  /** Distinguishes configured 0 from missing Core commission configuration. */
  commissionStatus: SellerCommissionDisplayStatus;
  /** ISO currency from Core — used to format explicit zero without inventing amounts. */
  currency: string;
  /** Localized explicit-zero amount, e.g. 0 kr. Empty when commission is not an explicit zero. */
  commissionZeroLabel: string;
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
  /** Precise promote block — UI shows exact reason, not a generic mash-up. */
  promoteBlockReason: SellerPromoteBlockReason;
  availabilityStatus: SellerProductAvailabilityStatus;
  /** Core certification status for this product family (shared across variants). */
  certificationStatus: string | null;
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
  const catalogName = cspProductDisplayNameForLocale(productKey, locale);
  if (catalogName) return catalogName;
  const entry = CANONICAL_PRODUCT_REGISTRY.find((row) => row.productKey === productKey);
  const code = matchCustomerActiveLocale(locale);
  const localized = code ? entry?.copy[code as ProductCatalogLocaleCode]?.title?.trim() : "";
  if (localized) return localized;
  if (code || !locale.trim()) return sellerRegisterProductDisplayName(productKey, locale);
  return sellerRegisterProductDisplayName("unknown", locale);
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

/**
 * Seller-facing commission amount only — never long English trigger prose.
 * Trigger/frequency render separately via earningTrigger + localized labels.
 */
export function formatSellerFacingCommissionLabel(input: {
  mode: ProductCommissionRegisterDraft["mode"];
  fixedAmountMajor: number | null;
  percentRate: number | null;
  currency: string;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"];
  locale?: string;
}): string {
  void input.earningTrigger;
  if (input.mode === "fixed" && input.fixedAmountMajor != null) {
    if (input.fixedAmountMajor === 0) return "";
    return formatSellerFacingAmount(input.fixedAmountMajor, input.locale, {
      style: "currency",
      currency: input.currency,
      maximumFractionDigits: 0,
    });
  }
  if (input.mode === "percent" && input.percentRate != null) {
    if (input.percentRate === 0) return "";
    return formatSellerFacingAmount(input.percentRate, input.locale, {
      style: "percent",
      maximumFractionDigits: 2,
    });
  }
  return "";
}

/** Explicit configured zero — never used for missing or failed commission reads. */
export function formatSellerFacingZeroCommissionLabel(input: {
  mode: ProductCommissionRegisterDraft["mode"];
  currency: string;
  locale?: string;
}): string {
  if (input.mode === "percent") {
    return formatSellerFacingAmount(0, input.locale, {
      style: "percent",
      maximumFractionDigits: 2,
    });
  }
  if (!input.currency.trim()) return "";
  return formatSellerFacingAmount(0, input.locale, {
    style: "currency",
    currency: input.currency,
    maximumFractionDigits: 0,
  });
}

export function sellerCommissionFrequencyKey(
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"] | null,
): "one_time" | "recurring" | null {
  if (!earningTrigger) return null;
  if (earningTrigger === "every_qualifying_payment") return "recurring";
  return "one_time";
}

/** Localized customer price with billing interval suffix — never invent amounts. */
export function formatSellerFacingPriceLabel(input: {
  amountMajor: number | null;
  currency: string;
  billingInterval: "month" | "year" | "one_time" | null;
  locale?: string;
  perMonthSuffix: string;
  perYearSuffix: string;
}): string | null {
  if (input.amountMajor == null || !Number.isFinite(input.amountMajor)) return null;
  const amount = formatSellerFacingAmount(input.amountMajor, input.locale, {
    style: "currency",
    currency: input.currency,
    maximumFractionDigits: 0,
  });
  if (input.billingInterval === "month") return `${amount}${input.perMonthSuffix}`;
  if (input.billingInterval === "year") return `${amount}${input.perYearSuffix}`;
  return amount;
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
  /** Company-scoped referral token — never reuse Aipify token for merchant rows. */
  referralToken?: string | null;
  referralChannel?: string | null;
  /** Raw Core certification status for the product family. */
  certificationStatus?: string | null;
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
  /** Growth public sellers copy `/p/{slug}/{product}` instead of `/r/{token}/p/...`. */
  referralPathStyle?: "csp" | "growth" | "merchant";
  products: SellerSalesProductInput[];
  /** When set, overrides canPromote after token check (certification / publication gates). */
  promoteAllowedByProductKey?: Record<string, boolean>;
  /** productKey → raw certification status from Core overview. */
  certificationStatusByProductKey?: Record<string, string | null>;
  /** When false, strip commission labels even if Core slots exist (unauthorized viewer). */
  commissionVisible?: boolean;
  /** Locale for amount formatting (never hardcodes EN trigger prose). */
  locale?: string;
  /** Localized price interval suffixes, e.g. "/mnd" / "/år". */
  pricePerMonthSuffix?: string;
  pricePerYearSuffix?: string;
  /**
   * When true (default), unset commission blocks personal share links.
   * Explicit zero remains promotable when other gates pass.
   */
  requireCommissionConfiguredToPromote?: boolean;
}): SellerSalesProductsModel {
  const columns = ["name", "price", "commission", "link", "actions"] as const;
  const commissionVisible = input.commissionVisible !== false;
  const requireCommission = input.requireCommissionConfiguredToPromote !== false;
  const locale = input.locale ?? "";
  const perMonth = input.pricePerMonthSuffix ?? "";
  const perYear = input.pricePerYearSuffix ?? "";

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
      !commissionVisible || commissionStatus === "missing" || commissionStatus === "zero"
        ? ""
        : formatSellerFacingCommissionLabel({
            mode: p.draft.mode,
            fixedAmountMajor: p.draft.fixedAmountMajor,
            percentRate: p.draft.percentRate,
            currency: p.draft.currency,
            earningTrigger: p.draft.earningTrigger,
            locale,
          });
    const commissionZeroLabel =
      commissionVisible && commissionStatus === "zero"
        ? formatSellerFacingZeroCommissionLabel({
            mode: p.draft.mode,
            currency: p.draft.currency,
            locale,
          })
        : "";
    const companyId = p.companyId?.trim() || SELLER_COMPANY_NAV_AIPIFY_ID;
    const productKey = p.id.includes("::") ? p.id.split("::")[0] ?? p.id : p.id;
    const variantKey = parseVariantKey(p.id);
    const billingInterval = parseBillingInterval(p.id);
    const ref = formatSellerFacingPriceLabel({
      amountMajor: p.draft.referencePriceMajor,
      currency: p.draft.currency,
      billingInterval,
      locale,
      perMonthSuffix: perMonth,
      perYearSuffix: perYear,
    });
    const certOk =
      input.promoteAllowedByProductKey == null
        ? true
        : Boolean(input.promoteAllowedByProductKey[productKey]);
    const commissionOk =
      commissionStatus === "configured" || commissionStatus === "zero";
    const token =
      p.referralToken?.trim() ||
      (companyId === SELLER_COMPANY_NAV_AIPIFY_ID
        ? input.generalReferralToken?.trim() || null
        : null);
    const channel =
      (p.referralChannel ?? input.referralChannel ?? "referral_link").trim() ||
      "referral_link";

    // Missing commission must not yield a usable share link (fail closed).
    const mayIssueLink = certOk && (!requireCommission || commissionOk);

    let productLinkPath = "";
    if (token && mayIssueLink && isCspLinkCode(token)) {
      productLinkPath =
        buildCspPublicLinkPath({
          code: token,
          productKey,
          channel,
          variantKey: variantKey ?? undefined,
          billingInterval: billingInterval ?? undefined,
        }) ?? "";
    } else if (token && mayIssueLink && input.referralPathStyle === "growth") {
      const qs = new URLSearchParams();
      qs.set("channel", channel);
      if (variantKey) qs.set("variant", variantKey);
      if (billingInterval) qs.set("interval", billingInterval);
      productLinkPath = `/p/${encodeURIComponent(token)}/${encodeURIComponent(productKey)}?${qs.toString()}`;
    } else if (token && mayIssueLink) {
      const qs = new URLSearchParams();
      if (variantKey) qs.set("variant", variantKey);
      if (billingInterval) qs.set("interval", billingInterval);
      const q = qs.toString();
      productLinkPath = `/r/${token}/p/${encodeURIComponent(productKey)}${q ? `?${q}` : ""}`;
    }

    let availabilityStatus: SellerProductAvailabilityStatus =
      p.availabilityStatus ?? "active_for_seller_sales";
    let promoteBlockReason: SellerPromoteBlockReason = null;

    if (p.availabilityStatus == null) {
      if (!certOk) {
        availabilityStatus = "certification_required";
        promoteBlockReason = "not_certified";
      } else if (requireCommission && !commissionOk) {
        availabilityStatus = "commission_not_configured";
        promoteBlockReason = "commission_missing";
      } else if (!token) {
        availabilityStatus = "not_enabled_for_seller_sales";
        promoteBlockReason = "no_token";
      } else if (!productLinkPath) {
        availabilityStatus = "not_enabled_for_seller_sales";
        promoteBlockReason = "not_enabled";
      }
    } else if (p.availabilityStatus === "certification_required") {
      promoteBlockReason = "not_certified";
    } else if (p.availabilityStatus === "checkout_unavailable") {
      promoteBlockReason = "checkout_unavailable";
    } else if (!certOk) {
      promoteBlockReason = "not_certified";
      if (availabilityStatus === "active_for_seller_sales") {
        availabilityStatus = "certification_required";
      }
    } else if (requireCommission && !commissionOk) {
      promoteBlockReason = "commission_missing";
      if (availabilityStatus === "active_for_seller_sales") {
        availabilityStatus = "commission_not_configured";
      }
    }

    const earningTrigger =
      commissionVisible &&
      commissionStatus !== "missing" &&
      p.earningTriggerAuthoritative === true
        ? p.draft.earningTrigger
        : null;

    const certificationStatus =
      p.certificationStatus ??
      input.certificationStatusByProductKey?.[productKey] ??
      null;

    const canPromote =
      Boolean(productLinkPath) &&
      availabilityStatus === "active_for_seller_sales" &&
      promoteBlockReason == null;

    return {
      productId: p.id,
      productKey,
      companyId,
      name: p.draft.productName,
      thumbnailUrl: resolveSellerCanonicalThumbnail(productKey, p.draft.imageUrl),
      approvedSalesDescription: p.draft.shortDescription?.trim() || null,
      referencePriceLabel: ref,
      commissionLabel: commissionLabel ?? "",
      commissionFrequencyKey: sellerCommissionFrequencyKey(earningTrigger),
      commissionConfigured: commissionStatus !== "missing",
      commissionStatus,
      currency: p.draft.currency,
      commissionZeroLabel,
      earningTrigger,
      billingInterval,
      variantKey,
      sortOrder: Number.isFinite(p.sortOrder) ? Number(p.sortOrder) : 0,
      productLinkPath: canPromote ? productLinkPath : "",
      canPromote,
      promoteBlockReason,
      availabilityStatus,
      certificationStatus,
    };
  });

  rows.sort((a, b) => {
    if (a.companyId !== b.companyId) return a.companyId.localeCompare(b.companyId);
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

export type SellerCommissionIntervalCell = {
  interval: "month" | "year";
  variantPresent: boolean;
  readFailed: boolean;
  status: SellerCommissionDisplayStatus;
  amountLabel: string;
  zeroLabel: string;
  frequencyKey: "one_time" | "recurring" | null;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"] | null;
};

export type SellerSalesProductDisplayRow = SellerSalesProductRow & {
  selectedInterval: "month" | "year";
  monthCommission: SellerCommissionIntervalCell;
  yearCommission: SellerCommissionIntervalCell;
};

function sellerSalesVariantGroupKey(row: SellerSalesProductRow): string {
  return `${row.companyId}::${row.productKey}::${row.variantKey ?? ""}`;
}

function intervalCellFromRow(
  interval: "month" | "year",
  row: SellerSalesProductRow | undefined,
): SellerCommissionIntervalCell {
  if (!row) {
    return {
      interval,
      variantPresent: false,
      readFailed: false,
      status: "missing",
      amountLabel: "",
      zeroLabel: "",
      frequencyKey: null,
      earningTrigger: null,
    };
  }
  const readFailed =
    row.availabilityStatus === "variants_unavailable" ||
    row.availabilityStatus === "data_unavailable";
  return {
    interval,
    variantPresent: true,
    readFailed,
    status: row.commissionStatus,
    amountLabel: row.commissionLabel,
    zeroLabel: row.commissionZeroLabel,
    frequencyKey: row.commissionFrequencyKey,
    earningTrigger: row.earningTrigger,
  };
}

function selectedIntervalRow(
  group: readonly SellerSalesProductRow[],
  selectedInterval: "month" | "year",
): SellerSalesProductRow | null {
  const exact = group.find((row) => row.billingInterval === selectedInterval);
  if (exact) return exact;
  const oneTime = group.find((row) => row.billingInterval === "one_time");
  if (oneTime) return oneTime;
  const unspecified = group.find((row) => row.billingInterval == null);
  if (unspecified) return unspecified;
  return null;
}

/**
 * Keep one product row per company/package. Price and sales link follow the
 * selected billing period; month and year commission stay visible together.
 */
export function groupSellerSalesRowsForSelectedInterval(
  rows: readonly SellerSalesProductRow[],
  selectedInterval: "month" | "year",
): SellerSalesProductDisplayRow[] {
  const groups = new Map<string, SellerSalesProductRow[]>();
  for (const row of rows) {
    const key = sellerSalesVariantGroupKey(row);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const display: SellerSalesProductDisplayRow[] = [];
  for (const group of groups.values()) {
    const monthRow =
      group.find((row) => row.billingInterval === "month") ??
      group.find((row) => row.billingInterval === "one_time") ??
      group.find((row) => row.billingInterval == null);
    const yearRow = group.find((row) => row.billingInterval === "year");
    const selected = selectedIntervalRow(group, selectedInterval);
    const fallback = selected ?? monthRow ?? yearRow ?? group[0];
    if (!fallback) continue;

    const selectedMissing = selected == null;
    display.push({
      ...fallback,
      selectedInterval,
      billingInterval: selected?.billingInterval ?? fallback.billingInterval,
      referencePriceLabel: selectedMissing ? null : selected.referencePriceLabel,
      productLinkPath: selectedMissing ? "" : selected.productLinkPath,
      canPromote: selectedMissing ? false : selected.canPromote,
      promoteBlockReason: selectedMissing
        ? fallback.promoteBlockReason ?? "not_enabled"
        : selected.promoteBlockReason,
      availabilityStatus: selectedMissing
        ? fallback.availabilityStatus === "certification_required"
          ? "certification_required"
          : "not_enabled_for_seller_sales"
        : selected.availabilityStatus,
      productId: selected?.productId ?? fallback.productId,
      name: selected?.name ?? fallback.name,
      monthCommission: intervalCellFromRow("month", monthRow),
      yearCommission: intervalCellFromRow("year", yearRow),
    });
  }

  display.sort((a, b) => {
    if (a.companyId !== b.companyId) return a.companyId.localeCompare(b.companyId);
    const fa = sellerCatalogFamilySortKey(a.productKey);
    const fb = sellerCatalogFamilySortKey(b.productKey);
    if (fa !== fb) return fa - fb;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });
  return display;
}
