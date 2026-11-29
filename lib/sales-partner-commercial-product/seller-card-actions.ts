/**
 * Seller product card actions — Info / Share only.
 * Never mix storefront purchase CTA with seller share CTA.
 */

export const SELLER_CARD_PRIMARY_ACTIONS = ["info", "share"] as const;
export type SellerCardPrimaryAction = (typeof SELLER_CARD_PRIMARY_ACTIONS)[number];

export type SellerCardActionModel = {
  actions: readonly SellerCardPrimaryAction[];
  /** Purchase belongs to Agent 1 storefront — never on seller share card. */
  purchaseCtaAllowed: false;
  shareRequiresPersonalLink: true;
  infoRequiresCatalogRow: true;
};

export function buildSellerCardActionModel(): SellerCardActionModel {
  return {
    actions: SELLER_CARD_PRIMARY_ACTIONS,
    purchaseCtaAllowed: false,
    shareRequiresPersonalLink: true,
    infoRequiresCatalogRow: true,
  };
}

export function isSellerShareActionEnabled(personalSalesLink: string | null | undefined): boolean {
  return typeof personalSalesLink === "string" && personalSalesLink.trim().length > 0;
}
