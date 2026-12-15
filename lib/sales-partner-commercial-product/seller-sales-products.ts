/**
 * Seller "My sales products" — compact four-column list contract for Agent 2.
 * Columns: Name | Price | Commission | Link. Core-driven; no hardcoded catalog.
 */

import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { previewProductCommission } from "./product-commission-register";

export type SellerSalesProductRow = {
  productId: string;
  name: string;
  thumbnailUrl: string | null;
  /** Null when Core has no reference price — never invent or dash-placeholder. */
  referencePriceLabel: string | null;
  /** Empty when commission is not configured — UI shows localized unavailable. */
  commissionLabel: string;
  commissionConfigured: boolean;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"];
  productLinkPath: string;
  canPromote: boolean;
};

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
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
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
    const commissionLabel =
      p.draft.mode === "fixed" && p.draft.fixedAmountMajor != null
        ? `${p.draft.fixedAmountMajor} ${p.draft.currency}`
        : p.draft.mode === "percent" && p.draft.percentRate != null
          ? `${p.draft.percentRate}%`
          : null;
    const ref =
      p.draft.referencePriceMajor != null
        ? `${p.draft.referencePriceMajor} ${p.draft.currency}`
        : null;
    const token = input.generalReferralToken?.trim() || null;
    return {
      productId: p.id,
      name: p.draft.productName,
      thumbnailUrl: p.draft.imageUrl,
      referencePriceLabel: ref,
      commissionLabel: commissionLabel ?? "",
      commissionConfigured: commissionLabel != null,
      earningTrigger: p.draft.earningTrigger,
      productLinkPath: token ? `/r/${token}/p/${p.id}` : "",
      // Personal referral path is enough — do not require external salesPageUrl.
      canPromote: Boolean(token),
    };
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
