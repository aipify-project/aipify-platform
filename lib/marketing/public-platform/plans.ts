/**
 * Public Sales Partner plan presentation — capacity from commercial LEVEL_REQUIREMENTS.
 * Prices remain unpublished (honest) until Agent 1 checkout gates open.
 * Never invent purchasable prices or claim checkout when purchaseUiAllowed is false.
 */

import {
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "@/lib/sales-partner-commercial-product/constants";
import { buildSalesPartnerSalesPageModel } from "@/lib/sales-partner-commercial-product/sales-page";

export type PublicSalesPartnerPlanCard = {
  levelKey: Exclude<SalesPartnerCommercialLevelKey, "custom">;
  maxActiveSellers: number;
  /** Requirement hint only — not a live checkout price. */
  referencePriceMajorNokExVat: number;
  bestChoice: boolean;
  purchaseUiAllowed: false;
  ctaMode: "interest";
};

const LEVEL_ORDER = ["starter", "business", "professional", "enterprise"] as const;

/** 50-seller package is owner-designated BEST CHOICE when present in requirements. */
export function buildPublicSalesPartnerPlanCards(): PublicSalesPartnerPlanCard[] {
  const model = buildSalesPartnerSalesPageModel();
  return LEVEL_ORDER.map((levelKey) => {
    const req = SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[levelKey];
    return {
      levelKey,
      maxActiveSellers: req.maxActiveSellers,
      referencePriceMajorNokExVat: req.priceAmountMajorNokExVat,
      bestChoice: req.maxActiveSellers === 50,
      purchaseUiAllowed: false as const,
      ctaMode: "interest" as const,
    };
  }).filter((card) => {
    void model;
    return Number.isFinite(card.maxActiveSellers) && card.maxActiveSellers > 0;
  });
}

export function publicSalesPartnerInterestHref(levelKey: string): string {
  const params = new URLSearchParams({
    intent: "sales_partner",
    level: levelKey,
  });
  return `/contact/support?${params.toString()}`;
}
