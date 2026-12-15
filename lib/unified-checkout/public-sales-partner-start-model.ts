/**
 * Public Sales Partner package → UnifiedCheckoutPanel view model.
 * Prices/capacity from owner manifest + LEVEL capacity — never invent purchasable Stripe sessions.
 * Paid Bestill stays fail-closed; registration continue remains allowed.
 */

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "@/lib/app-commerce/stripe-live-owner-price-manifest-v1";
import { SALES_PARTNER_LEVEL_CAPACITY } from "@/lib/app-commerce/subscription-lifecycle";
import {
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "@/lib/sales-partner-commercial-product/constants";
import {
  buildPriceOptionFromAuthoritativeAmount,
  type UnifiedCheckoutCustomerFields,
  type UnifiedCheckoutViewModel,
} from "./view-model";
import type { UnifiedCheckoutLabels } from "./labels";

export const SALES_PARTNER_PUBLIC_PLAN_KEYS = [
  "starter",
  "business",
  "professional",
  "enterprise",
] as const;

export type SalesPartnerPublicPlanKey = (typeof SALES_PARTNER_PUBLIC_PLAN_KEYS)[number];

export function isSalesPartnerPublicPlanKey(value: unknown): value is SalesPartnerPublicPlanKey {
  return (
    typeof value === "string" &&
    (SALES_PARTNER_PUBLIC_PLAN_KEYS as readonly string[]).includes(value)
  );
}

const LEVEL_DISPLAY: Record<SalesPartnerPublicPlanKey, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

function manifestAmountMinor(
  level: SalesPartnerPublicPlanKey,
  interval: "month" | "year",
): number | null {
  const key = `sales_partner_${level}_${interval}`;
  const row = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.find((r) => r.manifestKey === key);
  return row?.unitAmountMinor ?? null;
}

export function salesPartnerPublicStartHref(
  plan: SalesPartnerPublicPlanKey,
  startPath = "/start",
): string {
  const params = new URLSearchParams({
    product: "sales_partner_commercial",
    plan,
  });
  return `${startPath}?${params.toString()}`;
}

export function buildPublicSalesPartnerStartCheckoutModel(input: {
  plan: SalesPartnerPublicPlanKey;
  locale: string;
  checkoutLabels: UnifiedCheckoutLabels;
  customerFields: UnifiedCheckoutCustomerFields;
  selectedOptionId: string | null;
  /** Localized sellers unit, e.g. "sellers" / "selgere". */
  sellersUnitLabel: string;
  checkoutUnavailableHint?: string | null;
}): UnifiedCheckoutViewModel {
  const uc = input.checkoutLabels;
  const req = SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[input.plan];
  const cap = SALES_PARTNER_LEVEL_CAPACITY[input.plan];
  const sellers = cap.maxActiveSellers ?? req.maxActiveSellers;
  const currency = "NOK" as const;

  const monthlyMinor =
    manifestAmountMinor(input.plan, "month") ??
    (cap.monthlyNokExVat != null ? Math.round(cap.monthlyNokExVat * 100) : null);
  const annualMinor = manifestAmountMinor(input.plan, "year");

  const options = [];
  if (monthlyMinor != null) {
    options.push(
      buildPriceOptionFromAuthoritativeAmount({
        id: `sales_partner_commercial_${input.plan}_month`,
        purchaseModel: "subscription",
        interval: "month",
        amountMinor: monthlyMinor,
        currency,
        taxBehavior: "exclusive",
        purchasable: false,
        formattedNet: formatAppMoney(monthlyMinor / 100, currency, input.locale),
        formattedGross: null,
        taxQuote: null,
        cadenceLabel: "/ " + (input.locale.startsWith("en") ? "mo" : "mnd"),
        pendingTaxLabel: uc.taxPending,
      }),
    );
  }
  if (annualMinor != null) {
    options.push(
      buildPriceOptionFromAuthoritativeAmount({
        id: `sales_partner_commercial_${input.plan}_year`,
        purchaseModel: "subscription",
        interval: "year",
        amountMinor: annualMinor,
        currency,
        taxBehavior: "exclusive",
        purchasable: false,
        formattedNet: formatAppMoney(annualMinor / 100, currency, input.locale),
        formattedGross: null,
        taxQuote: null,
        cadenceLabel: "/ " + (input.locale.startsWith("en") ? "yr" : "år"),
        pendingTaxLabel: uc.taxPending,
      }),
    );
  }

  const selectedOptionId =
    input.selectedOptionId && options.some((o) => o.id === input.selectedOptionId)
      ? input.selectedOptionId
      : options[0]?.id ?? null;

  const productName = `Sales Partner ${LEVEL_DISPLAY[input.plan]}`;

  return {
    context: "public",
    productKey: "sales_partner_commercial",
    productName,
    productKindLabel: uc.modulePack,
    description: null,
    capacityBadge: `${sellers} ${input.sellersUnitLabel}`.trim(),
    iconKey: "product.sales_partner",
    changePackageHref: "/sales-partner#plans",
    changePackageLabel: uc.changePackage,
    benefits: [
      {
        id: "capacity",
        label: `${sellers} ${input.sellersUnitLabel}`.trim(),
      },
    ],
    options,
    selectedOptionId,
    customerFields: input.customerFields,
    organizationSummary: null,
    orderEnabled: false,
    orderDisabledReason: input.checkoutUnavailableHint?.trim() || uc.checkoutClosed,
    allowRegistrationContinue: true,
    stripeRedirectHint: null,
  };
}

export type { SalesPartnerCommercialLevelKey };
