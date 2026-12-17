/**
 * Seller "My sales products" — compact four-column list contract for Agent 2.
 * Columns: Name | Price | Commission | Link. Core-driven; no hardcoded catalog.
 */

import {
  buildCspPublicLinkPath,
  isCspLinkCode,
} from "@/lib/certified-sales-partner/attribution-policy";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { previewProductCommission } from "./product-commission-register";

export type SellerCommissionDisplayStatus = "missing" | "zero" | "configured";

export type SellerSalesProductRow = {
  productId: string;
  /** Canonical product_key (family) for grouping and detail deep-links. */
  productKey: string;
  name: string;
  thumbnailUrl: string | null;
  /** Null when Core has no reference price — never invent or dash-placeholder. */
  referencePriceLabel: string | null;
  /** Empty when commission is not configured — UI shows localized unavailable. */
  commissionLabel: string;
  commissionConfigured: boolean;
  /** Distinguishes configured 0 from missing Core commission configuration. */
  commissionStatus: SellerCommissionDisplayStatus;
  /** Billing interval parsed from productId `key::variant::interval` when present. */
  billingInterval: "month" | "year" | "one_time" | null;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"];
  productLinkPath: string;
  canPromote: boolean;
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

function parseBillingInterval(productId: string): "month" | "year" | "one_time" | null {
  const parts = productId.split("::");
  const last = parts[parts.length - 1];
  if (last === "month" || last === "year" || last === "one_time") return last;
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

export type SellerSalesProductsModel = {
  generalReferralReady: boolean;
  generalReferralToken: string | null;
  trackingReady: boolean;
  unavailableReason: "no_published_products" | "integration_unverified" | "seller_inactive" | null;
  /** Compact list columns: Name · Price · Commission · Link */
  columns: readonly ["name", "price", "commission", "link"];
  rows: SellerSalesProductRow[];
};

export function buildSellerSalesProductsModel(input: {
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  /** Core channel_origin for the issued link — defaults to referral_link. */
  referralChannel?: string | null;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
  /** When set, overrides canPromote after token check (certification / publication gates). */
  promoteAllowedByProductKey?: Record<string, boolean>;
}): SellerSalesProductsModel {
  const columns = ["name", "price", "commission", "link"] as const;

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
    const commissionStatus = resolveCommissionStatus(p.draft);
    const commissionLabel =
      commissionStatus === "missing"
        ? null
        : p.draft.mode === "fixed" && p.draft.fixedAmountMajor != null
          ? `${p.draft.fixedAmountMajor} ${p.draft.currency}`
          : p.draft.mode === "percent" && p.draft.percentRate != null
            ? `${p.draft.percentRate}%`
            : null;
    const ref =
      p.draft.referencePriceMajor != null
        ? `${p.draft.referencePriceMajor} ${p.draft.currency}`
        : null;
    const token = input.generalReferralToken?.trim() || null;
    const productKey = p.id.includes("::") ? p.id.split("::")[0] ?? p.id : p.id;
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
        }) ?? "";
    } else if (token && certOk) {
      // Non-CSP tokens (if Core ever returns another verified shape) keep /r/ share form.
      productLinkPath = `/r/${token}/p/${encodeURIComponent(productKey)}`;
    }
    return {
      productId: p.id,
      productKey,
      name: p.draft.productName,
      thumbnailUrl: resolveSellerCanonicalThumbnail(productKey, p.draft.imageUrl),
      referencePriceLabel: ref,
      commissionLabel: commissionLabel ?? "",
      commissionConfigured: commissionStatus !== "missing",
      commissionStatus,
      billingInterval: parseBillingInterval(p.id),
      earningTrigger: p.draft.earningTrigger,
      productLinkPath,
      // Core-issued code + certification/publication + public destination — never invent codes.
      canPromote: Boolean(productLinkPath),
    };
  });

  rows.sort((a, b) => {
    const fa = sellerCatalogFamilySortKey(a.productKey);
    const fb = sellerCatalogFamilySortKey(b.productKey);
    if (fa !== fb) return fa - fb;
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
