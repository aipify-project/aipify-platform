/**
 * Seller product three-dot actions — destinations only, never invented stats.
 * Feature owner: CUSTOMER APP (Seller Panel). Distinct from Platform ProductAdminActionsMenu.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { SellerSalesProductRow } from "./seller-sales-products";

export const SELLER_PRODUCT_ACTION_IDS = [
  "view_product",
  "open_sales_link",
  "copy_sales_link",
  "view_commission_terms",
  "marketing_materials",
  "download_images",
  "copy_sales_description",
  "product_sales_stats",
  "product_training",
  "kompis_help",
] as const;

export type SellerProductActionId = (typeof SELLER_PRODUCT_ACTION_IDS)[number];

export type SellerProductActionAvailability =
  | { kind: "enabled" }
  | { kind: "disabled"; reason: string }
  | { kind: "hidden" };

export type SellerProductActionItem = {
  id: SellerProductActionId;
  label: string;
  availability: SellerProductActionAvailability;
  href?: string;
  /** Open href in a new tab (personal sales link). */
  external?: boolean;
  separatorBefore?: boolean;
};

export type SellerProductActionLabels = {
  menuAria: string;
  viewProduct: string;
  openSalesLink: string;
  copySalesLink: string;
  viewCommissionTerms: string;
  marketingMaterials: string;
  downloadImages: string;
  copySalesDescription: string;
  productSalesStats: string;
  productTraining: string;
  kompisHelp: string;
  linkUnavailable: string;
  descriptionUnavailable: string;
  imageUnavailable: string;
  commissionUnavailable: string;
};

export function sellerProductDetailHref(productKey: string): string {
  return `/app/explore?product=${encodeURIComponent(productKey)}&view=seller`;
}

export function sellerProductMaterialsHref(productKey: string): string {
  return `${FOUNDATION_NAV_BINDINGS.salesPartnerMaterials}?product=${encodeURIComponent(productKey)}`;
}

export function sellerProductSalesStatsHref(productKey: string): string {
  return `${FOUNDATION_NAV_BINDINGS.salesPartnerSales}?product=${encodeURIComponent(productKey)}`;
}

export function sellerProductTrainingHref(productKey: string): string {
  return `${FOUNDATION_NAV_BINDINGS.salesPartnerAcademy}?product=${encodeURIComponent(productKey)}`;
}

/**
 * Resolve company-owned seller commission terms for a product.
 * Never points at Aipify platform terms for another company's catalog.
 */
export function sellerCommissionTermsHref(input: {
  companyId: string | null | undefined;
  productKey?: string | null;
}): string {
  const companyId = input.companyId?.trim() || "";
  const productKey = input.productKey?.trim() || "";
  const params = new URLSearchParams();
  if (companyId) params.set("company", companyId);
  if (productKey) params.set("product", productKey);
  const qs = params.toString();
  return qs
    ? `/app/sales-partner/commission-terms?${qs}`
    : "/app/sales-partner/commission-terms";
}

/** @deprecated Use sellerCommissionTermsHref — kept for older call sites. */
export function sellerCommissionHelpHref(): string {
  return sellerCommissionTermsHref({ companyId: null });
}

export function sellerKompisHelpHref(): string {
  return FOUNDATION_NAV_BINDINGS.kompisOperatorPreserved;
}

/**
 * Build seller ellipsis items from a compact sales row.
 * Disabled when destination or payload is missing — never invent content.
 */
export function buildSellerProductActionItems(input: {
  row: SellerSalesProductRow;
  labels: SellerProductActionLabels;
  approvedSalesDescription: string | null;
}): SellerProductActionItem[] {
  const { row, labels } = input;
  const description = input.approvedSalesDescription?.trim() || null;
  const imageUrl = row.thumbnailUrl?.trim() || null;
  const linkOk = row.canPromote && Boolean(row.productLinkPath);
  const commissionOk =
    row.commissionStatus === "configured" || row.commissionStatus === "zero";

  return [
    {
      id: "view_product",
      label: labels.viewProduct,
      availability: { kind: "enabled" },
      href: sellerProductDetailHref(row.productKey),
    },
    {
      id: "open_sales_link",
      label: labels.openSalesLink,
      availability: linkOk
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.linkUnavailable },
      href: linkOk ? row.productLinkPath : undefined,
      external: true,
    },
    {
      id: "copy_sales_link",
      label: labels.copySalesLink,
      availability: linkOk
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.linkUnavailable },
    },
    {
      id: "view_commission_terms",
      label: labels.viewCommissionTerms,
      availability: commissionOk
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.commissionUnavailable },
      href: sellerCommissionTermsHref({
        companyId: row.companyId,
        productKey: row.productKey,
      }),
      separatorBefore: true,
    },
    {
      id: "marketing_materials",
      label: labels.marketingMaterials,
      availability: { kind: "enabled" },
      href: sellerProductMaterialsHref(row.productKey),
    },
    {
      id: "download_images",
      label: labels.downloadImages,
      availability: imageUrl
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.imageUnavailable },
      href: imageUrl ?? undefined,
      external: true,
    },
    {
      id: "copy_sales_description",
      label: labels.copySalesDescription,
      availability: description
        ? { kind: "enabled" }
        : { kind: "disabled", reason: labels.descriptionUnavailable },
    },
    {
      id: "product_sales_stats",
      label: labels.productSalesStats,
      availability: { kind: "enabled" },
      href: sellerProductSalesStatsHref(row.productKey),
      separatorBefore: true,
    },
    {
      id: "product_training",
      label: labels.productTraining,
      availability: { kind: "enabled" },
      href: sellerProductTrainingHref(row.productKey),
    },
    {
      id: "kompis_help",
      label: labels.kompisHelp,
      availability: { kind: "enabled" },
      href: sellerKompisHelpHref(),
      separatorBefore: true,
    },
  ];
}
