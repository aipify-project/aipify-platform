/**
 * Shared checkout presentation contract — public /start + APP product purchase.
 * Stripe Price / Core mapping remain authoritative; this module never invents amounts or tax rates.
 */

export type UnifiedCheckoutContext = "public" | "app";

export type UnifiedPurchaseModel = "subscription" | "one_time" | "free";

export type UnifiedBillingInterval = "month" | "year" | "one_time" | "free";

export type UnifiedTaxBehavior = "exclusive" | "inclusive" | "unknown";

export type UnifiedTaxDisplayStatus =
  | "verified"
  | "pending_customer_details"
  | "unavailable"
  | "not_applicable";

export type UnifiedMoneyLine = {
  amountMinor: number | null;
  currency: string;
  /** Major-unit display already formatted for locale, or null when unavailable. */
  formatted: string | null;
};

export type UnifiedCheckoutPriceOption = {
  id: string;
  purchaseModel: UnifiedPurchaseModel;
  interval: UnifiedBillingInterval;
  taxBehavior: UnifiedTaxBehavior;
  net: UnifiedMoneyLine;
  tax: UnifiedMoneyLine & { label: string | null; rateLabel: string | null };
  gross: UnifiedMoneyLine;
  taxStatus: UnifiedTaxDisplayStatus;
  purchasable: boolean;
  /** Recurring cadence label suffix e.g. per month — never invent. */
  cadenceLabel: string | null;
};

export type UnifiedCheckoutBenefit = {
  id: string;
  label: string;
};

export type UnifiedCheckoutCustomerFields = {
  email: string;
  website: string;
  company: string;
  language: string;
};

export type UnifiedCheckoutOrganizationSummary = {
  companyName: string;
  workspaceLabel: string;
};

export type UnifiedCheckoutViewModel = {
  context: UnifiedCheckoutContext;
  productKey: string;
  productName: string;
  productKindLabel: string;
  description: string | null;
  capacityBadge: string | null;
  iconKey: string | null;
  changePackageHref: string | null;
  changePackageLabel: string | null;
  benefits: UnifiedCheckoutBenefit[];
  options: UnifiedCheckoutPriceOption[];
  selectedOptionId: string | null;
  /** Public only — APP uses organizationSummary instead. */
  customerFields: UnifiedCheckoutCustomerFields | null;
  organizationSummary: UnifiedCheckoutOrganizationSummary | null;
  orderEnabled: boolean;
  orderDisabledReason: string | null;
  /**
   * When paid Stripe checkout is fail-closed, still allow collect → account
   * registration with the selected package. Never authorizes a charge.
   */
  allowRegistrationContinue: boolean;
  stripeRedirectHint: string | null;
};

export function resolveSelectedOption(
  model: UnifiedCheckoutViewModel,
): UnifiedCheckoutPriceOption | null {
  if (!model.options.length) return null;
  if (model.selectedOptionId) {
    const match = model.options.find((o) => o.id === model.selectedOptionId);
    if (match) return match;
  }
  return model.options.find((o) => o.purchasable) ?? model.options[0] ?? null;
}

/** Only models that exist in options — never invent one_time/subscription for the mockup. */
export function availablePurchaseModels(
  options: readonly UnifiedCheckoutPriceOption[],
): UnifiedPurchaseModel[] {
  const set = new Set<UnifiedPurchaseModel>();
  for (const option of options) set.add(option.purchaseModel);
  return Array.from(set);
}

export function optionsForPurchaseModel(
  options: readonly UnifiedCheckoutPriceOption[],
  model: UnifiedPurchaseModel,
): UnifiedCheckoutPriceOption[] {
  return options.filter((option) => option.purchaseModel === model);
}

/**
 * Build exclusive/inclusive display without inventing tax rates.
 * When Stripe tax quote is absent: show verified net (and gross when inclusive),
 * mark tax/gross pending — never hardcode 25% NOK VAT.
 */
export function buildPriceOptionFromAuthoritativeAmount(input: {
  id: string;
  purchaseModel: UnifiedPurchaseModel;
  interval: UnifiedBillingInterval;
  amountMinor: number;
  currency: string;
  taxBehavior: UnifiedTaxBehavior;
  purchasable: boolean;
  formattedNet: string | null;
  formattedGross: string | null;
  taxQuote:
    | {
        taxMinor: number;
        grossMinor: number;
        formattedTax: string | null;
        formattedGross: string | null;
        rateLabel: string | null;
      }
    | null;
  cadenceLabel: string | null;
  pendingTaxLabel: string;
}): UnifiedCheckoutPriceOption {
  const currency = input.currency.toUpperCase();
  if (input.purchaseModel === "free" || input.amountMinor === 0) {
    return {
      id: input.id,
      purchaseModel: "free",
      interval: "free",
      taxBehavior: "unknown",
      net: { amountMinor: 0, currency, formatted: input.formattedNet },
      tax: {
        amountMinor: 0,
        currency,
        formatted: input.formattedNet,
        label: null,
        rateLabel: null,
      },
      gross: { amountMinor: 0, currency, formatted: input.formattedGross ?? input.formattedNet },
      taxStatus: "not_applicable",
      purchasable: input.purchasable,
      cadenceLabel: null,
    };
  }

  if (input.taxQuote) {
    return {
      id: input.id,
      purchaseModel: input.purchaseModel,
      interval: input.interval,
      taxBehavior: input.taxBehavior,
      net: { amountMinor: input.amountMinor, currency, formatted: input.formattedNet },
      tax: {
        amountMinor: input.taxQuote.taxMinor,
        currency,
        formatted: input.taxQuote.formattedTax,
        label: input.pendingTaxLabel,
        rateLabel: input.taxQuote.rateLabel,
      },
      gross: {
        amountMinor: input.taxQuote.grossMinor,
        currency,
        formatted: input.taxQuote.formattedGross,
      },
      taxStatus: "verified",
      purchasable: input.purchasable,
      cadenceLabel: input.cadenceLabel,
    };
  }

  const pending =
    input.taxBehavior === "inclusive"
      ? ("pending_customer_details" as const)
      : ("pending_customer_details" as const);

  return {
    id: input.id,
    purchaseModel: input.purchaseModel,
    interval: input.interval,
    taxBehavior: input.taxBehavior,
    net: { amountMinor: input.amountMinor, currency, formatted: input.formattedNet },
    tax: {
      amountMinor: null,
      currency,
      formatted: null,
      label: input.pendingTaxLabel,
      rateLabel: null,
    },
    gross: {
      amountMinor: input.taxBehavior === "inclusive" ? input.amountMinor : null,
      currency,
      formatted: input.taxBehavior === "inclusive" ? input.formattedGross ?? input.formattedNet : null,
    },
    taxStatus: pending,
    purchasable: input.purchasable,
    cadenceLabel: input.cadenceLabel,
  };
}
