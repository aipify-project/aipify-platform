import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { catalogIntervalLabel, formatCatalogPrice } from "@/lib/app-portal/customer-catalog/presentation";
import type { UnifiedCheckoutLabels } from "./labels";
import {
  buildPriceOptionFromAuthoritativeAmount,
  type UnifiedCheckoutViewModel,
  type UnifiedPurchaseModel,
  type UnifiedBillingInterval,
  type UnifiedTaxBehavior,
} from "./view-model";

function toPurchaseModel(interval: string): UnifiedPurchaseModel {
  if (interval === "one_time") return "one_time";
  return "subscription";
}

function toInterval(interval: string): UnifiedBillingInterval {
  if (interval === "year") return "year";
  if (interval === "one_time") return "one_time";
  return "month";
}

function toTaxBehavior(tax: string | null | undefined): UnifiedTaxBehavior {
  if (tax === "inclusive") return "inclusive";
  if (tax === "exclusive") return "exclusive";
  return "unknown";
}

export function buildAppCatalogCheckoutModel(input: {
  product: CatalogProduct;
  title: string;
  description: string | null;
  labels: CustomerCatalogLabels;
  checkoutLabels: UnifiedCheckoutLabels;
  locale: string;
  selectedOfferId: string | null;
  organizationName: string | null;
}): UnifiedCheckoutViewModel {
  const { product, checkoutLabels: uc } = input;
  const options = product.prices
    .filter((price) => Boolean(price.offerId))
    .map((price) => {
      const amountMajor = price.amount;
      const amountMinor = Math.round(amountMajor * 100);
      return buildPriceOptionFromAuthoritativeAmount({
        id: price.offerId!,
        purchaseModel: toPurchaseModel(price.interval),
        interval: toInterval(price.interval),
        amountMinor,
        currency: price.currency,
        taxBehavior: toTaxBehavior(price.tax),
        purchasable: Boolean(product.checkoutEnabled && product.state === "not_licensed" && !product.lifetime),
        formattedNet: formatCatalogPrice(amountMajor, price.currency, input.locale),
        formattedGross: price.tax === "inclusive" ? formatCatalogPrice(amountMajor, price.currency, input.locale) : null,
        taxQuote: null,
        cadenceLabel: catalogIntervalLabel(price.interval, input.labels),
        pendingTaxLabel: uc.taxPending,
      });
    });

  const selectedOptionId =
    input.selectedOfferId && options.some((o) => o.id === input.selectedOfferId)
      ? input.selectedOfferId
      : options[0]?.id ?? null;

  const canOrder =
    Boolean(selectedOptionId) &&
    product.checkoutEnabled &&
    product.state === "not_licensed" &&
    !product.lifetime &&
    options.some((o) => o.id === selectedOptionId && o.purchasable);

  return {
    context: "app",
    productKey: product.id,
    productName: input.title,
    productKindLabel: uc.modulePack,
    description: input.description,
    capacityBadge: null,
    iconKey: null,
    changePackageHref: null,
    changePackageLabel: null,
    benefits: product.features.slice(0, 8).map((label, index) => ({
      id: `feature-${index}`,
      label,
    })),
    options,
    selectedOptionId,
    customerFields: null,
    organizationSummary: {
      companyName: input.organizationName?.trim() || "Workspace",
      workspaceLabel: input.organizationName?.trim() || "Workspace",
    },
    orderEnabled: canOrder,
    orderDisabledReason: canOrder ? null : input.labels.purchaseClosed || uc.checkoutClosed,
    allowRegistrationContinue: false,
    stripeRedirectHint: canOrder ? uc.stripeRedirectHint : null,
  };
}
