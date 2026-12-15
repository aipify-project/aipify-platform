/**
 * Shared commercial product card presentation — one component family for
 * APP customer store and seller sales products. Permission-aware projections
 * only; never invent prices, commissions, or Stripe IDs.
 */

export const COMMERCIAL_PRODUCT_VIEW_PREFERENCE_KEY = "aipify.commercial.product_view.v1";

export type CommercialProductViewMode = "card" | "list";

export type CommercialProductCardAudience = "customer" | "seller";

export type CommercialProductCardModel = {
  id: string;
  audience: CommercialProductCardAudience;
  title: string;
  /** Optional short benefit / feature lines (max 3 shown). */
  features: string[];
  /** Null when Core has no price — UI shows unavailable, never invents. */
  priceLabel: string | null;
  priceHint: string | null;
  imageUrl: string | null;
  detailHref: string;
  primaryHref: string | null;
  primaryAction: "open" | "copy_link" | "select_plan" | "learn_more" | "none";
  /** Seller-only — never rendered in customer projection. */
  commissionLabel: string | null;
  commissionConfigured: boolean;
  canPromote: boolean;
  promotePath: string | null;
};

/** Minimal seller row projection — avoids circular catalog imports. */
export type SellerCommercialRowInput = {
  productId: string;
  name: string;
  thumbnailUrl: string | null;
  referencePriceLabel: string | null;
  commissionLabel: string;
  commissionConfigured: boolean;
  productLinkPath: string;
  canPromote: boolean;
};

export function isCommercialProductViewMode(value: unknown): value is CommercialProductViewMode {
  return value === "card" || value === "list";
}

/** Default is card per owner amendment; list remains the approved alternate. */
export function readCommercialProductViewPreference(): CommercialProductViewMode {
  if (typeof window === "undefined") return "card";
  try {
    const raw = window.localStorage.getItem(COMMERCIAL_PRODUCT_VIEW_PREFERENCE_KEY);
    return isCommercialProductViewMode(raw) ? raw : "card";
  } catch {
    return "card";
  }
}

export function writeCommercialProductViewPreference(mode: CommercialProductViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMMERCIAL_PRODUCT_VIEW_PREFERENCE_KEY, mode);
  } catch {
    // ignore quota / private mode
  }
}

/**
 * Seller row → shared card model. Commission stays seller-scoped.
 */
export function sellerRowToCommercialProductCard(
  row: SellerCommercialRowInput,
  input: {
    detailHref: string;
    featureLines: string[];
  },
): CommercialProductCardModel {
  return {
    id: row.productId,
    audience: "seller",
    title: row.name,
    features: input.featureLines.slice(0, 3),
    priceLabel: row.referencePriceLabel,
    priceHint: null,
    imageUrl: row.thumbnailUrl,
    detailHref: input.detailHref,
    primaryHref: row.canPromote ? row.productLinkPath : null,
    primaryAction: row.canPromote ? "copy_link" : "learn_more",
    commissionLabel: row.commissionConfigured ? row.commissionLabel : null,
    commissionConfigured: row.commissionConfigured,
    canPromote: row.canPromote,
    promotePath: row.canPromote ? row.productLinkPath : null,
  };
}
