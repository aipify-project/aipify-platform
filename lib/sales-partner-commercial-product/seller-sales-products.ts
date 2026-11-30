/**
 * Seller "My sales products" rows — stacked list under merchant program context.
 * Generated from authorized published register; no hardcoded catalog.
 */

import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { previewProductCommission } from "./product-commission-register";

export type SellerSalesProductRow = {
  productId: string;
  name: string;
  thumbnailUrl: string | null;
  referencePriceLabel: string | null;
  commissionLabel: string;
  earningTrigger: ProductCommissionRegisterDraft["earningTrigger"];
  productLinkPath: string;
  canPromote: boolean;
};

export type SellerSalesProductsModel = {
  generalReferralReady: boolean;
  generalReferralToken: string | null;
  trackingReady: boolean;
  unavailableReason: "no_published_products" | "integration_unverified" | "seller_inactive" | null;
  rows: SellerSalesProductRow[];
};

export function buildSellerSalesProductsModel(input: {
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
}): SellerSalesProductsModel {
  if (!input.sellerActive) {
    return {
      generalReferralReady: false,
      generalReferralToken: null,
      trackingReady: false,
      unavailableReason: "seller_inactive",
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
      rows: [],
    };
  }

  const rows: SellerSalesProductRow[] = published.map((p) => {
    const preview = previewProductCommission(p.draft);
    const commissionLabel =
      p.draft.mode === "fixed" && p.draft.fixedAmountMajor != null
        ? `${p.draft.fixedAmountMajor} ${p.draft.currency}`
        : p.draft.mode === "percent" && p.draft.percentRate != null
          ? `${p.draft.percentRate}%`
          : "—";
    const ref =
      p.draft.referencePriceMajor != null
        ? `${p.draft.referencePriceMajor} ${p.draft.currency}`
        : null;
    void preview;
    return {
      productId: p.id,
      name: p.draft.productName,
      thumbnailUrl: p.draft.imageUrl,
      referencePriceLabel: ref,
      commissionLabel,
      earningTrigger: p.draft.earningTrigger,
      productLinkPath: `/r/${input.generalReferralToken ?? "pending"}/p/${p.id}`,
      canPromote: Boolean(input.generalReferralToken) && Boolean(p.draft.salesPageUrl),
    };
  });

  return {
    generalReferralReady: Boolean(input.generalReferralToken),
    generalReferralToken: input.generalReferralToken,
    trackingReady: input.trackingReady,
    unavailableReason: input.trackingReady ? null : "integration_unverified",
    rows,
  };
}
