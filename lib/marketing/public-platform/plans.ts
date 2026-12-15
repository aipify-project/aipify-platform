/**
 * Public Sales Partner plan presentation — capacity + display prices from Core/owner authority.
 * Paid Stripe checkout remains fail-closed until owner YES; CTAs open unified /start checkout.
 */

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { getPackageDisplayReference } from "@/lib/global-checkout/package-matrix";
import {
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "@/lib/sales-partner-commercial-product/constants";
import { buildSalesPartnerSalesPageModel } from "@/lib/sales-partner-commercial-product/sales-page";
import {
  isSalesPartnerPublicPlanKey,
  salesPartnerPublicStartHref,
  type SalesPartnerPublicPlanKey,
} from "@/lib/unified-checkout/public-sales-partner-start-model";

export type PublicSalesPartnerPlanCard = {
  levelKey: SalesPartnerPublicPlanKey;
  maxActiveSellers: number;
  /** Display reference only — not a live Stripe charge. */
  referencePriceMajorNokExVat: number;
  monthlyPriceLabel: string | null;
  annualPriceLabel: string | null;
  bestChoice: boolean;
  /** Stripe charge path — always false until Production checkout YES. */
  purchaseUiAllowed: false;
  ctaMode: "unified_checkout";
  checkoutHref: string;
};

const LEVEL_ORDER = ["starter", "business", "professional", "enterprise"] as const;

/** 50-seller package is owner-designated BEST CHOICE when present in requirements. */
export function buildPublicSalesPartnerPlanCards(locale = "en"): PublicSalesPartnerPlanCard[] {
  const model = buildSalesPartnerSalesPageModel();
  void model;
  return LEVEL_ORDER.map((levelKey) => {
    const req = SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[levelKey];
    const pkg = getPackageDisplayReference("sales_partner_commercial", levelKey);
    const monthly = pkg?.displayReference.monthlyNokMajor ?? req.priceAmountMajorNokExVat;
    const annual = pkg?.displayReference.yearlyNokMajor ?? null;
    return {
      levelKey,
      maxActiveSellers: req.maxActiveSellers,
      referencePriceMajorNokExVat: monthly,
      monthlyPriceLabel: formatAppMoney(monthly, "NOK", locale),
      annualPriceLabel: annual != null ? formatAppMoney(annual, "NOK", locale) : null,
      bestChoice: req.maxActiveSellers === 50,
      purchaseUiAllowed: false as const,
      ctaMode: "unified_checkout" as const,
      checkoutHref: salesPartnerPublicStartHref(levelKey),
    };
  }).filter((card) => Number.isFinite(card.maxActiveSellers) && card.maxActiveSellers > 0);
}

/** @deprecated Prefer salesPartnerPublicStartHref — kept for callers that still pass level. */
export function publicSalesPartnerInterestHref(levelKey: string): string {
  if (isSalesPartnerPublicPlanKey(levelKey)) {
    return salesPartnerPublicStartHref(levelKey);
  }
  return "/sales-partner#plans";
}

export type { SalesPartnerCommercialLevelKey, SalesPartnerPublicPlanKey };
