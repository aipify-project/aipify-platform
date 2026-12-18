import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import type { KompisWebPublicPlanId } from "@/lib/marketing/kompis-web-sales/plan-cta";
import { getKompisWebSalesPlanTruth } from "@/lib/marketing/kompis-web-sales/plans-from-catalog";
import {
  buildUnifiedCheckoutLabels,
  UNIFIED_CHECKOUT_LABELS_EN,
  type UnifiedCheckoutLabels,
} from "./labels";
import {
  buildPriceOptionFromAuthoritativeAmount,
  type UnifiedCheckoutCustomerFields,
  type UnifiedCheckoutViewModel,
} from "./view-model";

export function buildPublicKompisStartCheckoutModel(input: {
  plan: KompisWebPublicPlanId | null;
  locale: string;
  labels: KompisWebSalesLabels;
  checkoutLabels: UnifiedCheckoutLabels;
  customerFields: UnifiedCheckoutCustomerFields;
  selectedOptionId: string | null;
}): UnifiedCheckoutViewModel {
  const truth = getKompisWebSalesPlanTruth();
  const plan = input.plan ?? "free";
  const currency = truth.paidCurrency;
  const uc = input.checkoutLabels;

  if (plan === "free") {
    const freeOption = buildPriceOptionFromAuthoritativeAmount({
      id: "kompis_web_free",
      purchaseModel: "free",
      interval: "free",
      amountMinor: 0,
      currency,
      taxBehavior: "unknown",
      purchasable: true,
      formattedNet: formatAppMoney(0, currency, input.locale),
      formattedGross: formatAppMoney(0, currency, input.locale),
      taxQuote: null,
      cadenceLabel: null,
      pendingTaxLabel: uc.taxPending,
    });
    return {
      context: "public",
      productKey: "kompis_web",
      productName: input.labels.start.collectTitle,
      productKindLabel: uc.modulePack,
      description: input.labels.pricing.free.quota,
      capacityBadge: `${input.labels.pricing.free.quotaFigure} ${input.labels.pricing.free.quotaUnit}`,
      iconKey: "product.kompis_web",
      changePackageHref: input.labels.hrefs.home,
      changePackageLabel: uc.changePackage,
      benefits: input.labels.pricing.free.features.slice(0, 6).map((label, index) => ({
        id: `free-${index}`,
        label,
      })),
      options: [freeOption],
      selectedOptionId: freeOption.id,
      customerFields: input.customerFields,
      organizationSummary: null,
      orderEnabled: false,
      orderDisabledReason: null,
      allowRegistrationContinue: true,
      stripeRedirectHint: uc.freeOrderHint,
    };
  }

  const paidPlan = plan === "pro" ? truth.pro : truth.paid;
  const monthlyMinor = paidPlan.monthlyPrice?.amountMinor ?? null;
  const annualMinor = paidPlan.annualPrice?.amountMinor ?? null;
  const name = plan === "pro" ? input.labels.pricing.pro.name : input.labels.pricing.paid.name;
  const features =
    plan === "pro" ? input.labels.pricing.pro.features : input.labels.pricing.paid.features;
  const quotaFigure =
    plan === "pro" ? input.labels.pricing.pro.quotaFigure : input.labels.pricing.paid.quotaFigure;
  const quotaUnit =
    plan === "pro" ? input.labels.pricing.pro.quotaUnit : input.labels.pricing.paid.quotaUnit;
  const description =
    plan === "pro" ? input.labels.pricing.pro.tagline : input.labels.pricing.paid.tagline;
  const checkoutUnavailableHint =
    plan === "pro"
      ? input.labels.pricing.pro.checkoutUnavailable
      : input.labels.pricing.paid.checkoutUnavailable;

  const options = [];
  if (monthlyMinor != null) {
    options.push(
      buildPriceOptionFromAuthoritativeAmount({
        id: `kompis_web_${plan}_month`,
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
        id: `kompis_web_${plan}_year`,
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

  return {
    context: "public",
    productKey: "kompis_web",
    productName: name,
    productKindLabel: uc.modulePack,
    description,
    capacityBadge: `${quotaFigure} ${quotaUnit}`,
    iconKey: "product.kompis_web",
    changePackageHref: `${input.labels.hrefs.home}#pricing`,
    changePackageLabel: uc.changePackage,
    benefits: features.slice(0, 6).map((label, index) => ({
      id: `paid-${index}`,
      label,
    })),
    options,
    selectedOptionId,
    customerFields: input.customerFields,
    organizationSummary: null,
    // Paid Stripe charge remains fail-closed until owner YES + Stripe price bind.
    orderEnabled: false,
    orderDisabledReason: checkoutUnavailableHint || uc.checkoutClosed,
    allowRegistrationContinue: true,
    stripeRedirectHint: null,
  };
}

export function resolvePublicCheckoutLabels(
  marketingSection: unknown | null | undefined,
): UnifiedCheckoutLabels {
  if (marketingSection && typeof marketingSection === "object") {
    return buildUnifiedCheckoutLabels(marketingSection);
  }
  return UNIFIED_CHECKOUT_LABELS_EN;
}
