"use client";

import type { CatalogDisplayPlan, CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { computeAnnualSavings } from "@/lib/app-portal/customer-catalog/annual-savings";
import {
  evaluateOwnershipPurchaseGuard,
  resolvePopularPlanId,
  sortPlansByPriceAscending,
} from "@/lib/app-portal/customer-catalog/ownership-purchase-guard";
import { catalogIntervalLabel, formatCatalogPrice } from "@/lib/app-portal/customer-catalog/presentation";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import { CatalogPurchaseModal } from "./CatalogPurchaseModal";
import { useId, useState } from "react";

type Props = {
  product: CatalogProduct;
  title: string;
  description: string | null;
  labels: CustomerCatalogLabels;
  locale: string;
  initialInterval: CatalogInterval | null;
};

function resolveOfferForPlan(
  product: CatalogProduct,
  plan: CatalogDisplayPlan,
  interval: CatalogInterval,
) {
  const selectedPrice = plan.prices.find((price) => price.interval === interval);
  if (!selectedPrice) return null;
  const eligible = product.prices.filter(
    (price) =>
      price.offerId &&
      price.interval === interval &&
      price.amount === selectedPrice.amount &&
      price.currency === selectedPrice.currency &&
      (product.plans?.length ? price.variantKey === plan.id : price.offerId === plan.id),
  );
  return eligible.length === 1 ? eligible[0]! : null;
}

export function ProductStorePlans({ product, title, description, labels, locale, initialInterval: _storeInterval }: Props) {
  void _storeInterval;
  const radioName = useId();
  const plans: CatalogDisplayPlan[] = sortPlansByPriceAscending(
    product.plans?.length
      ? product.plans
      : product.prices.map((price, index) => ({
          id: price.offerId ?? `price-${index}`,
          label: catalogIntervalLabel(price.interval, labels),
          quota: null,
          quotaKind: "none" as const,
          annualRenewsQuotaMonthly: false,
          prices: [{ ...price, tax: price.tax ?? "unknown" }],
        })),
  );
  const popularId = resolvePopularPlanId(plans);
  const [selectedId, setSelectedId] = useState<string | null>(popularId);
  const [purchaseInterval, setPurchaseInterval] = useState<CatalogInterval | null>(null);
  const selected = plans.find((plan) => plan.id === selectedId) ?? null;
  const ownership = evaluateOwnershipPurchaseGuard({
    product,
    selectedPlanId: selected?.id ?? null,
  });

  if (product.lifetime) return <p className="text-sm">{labels.stateLifetime}</p>;
  if (!plans.length) return <p className="text-sm" role="status">{labels.priceUnavailable}</p>;

  const number = new Intl.NumberFormat(locale);
  const capacity = product.capacity;
  const oneTimeOnly = plans.every((plan) => plan.prices.every((p) => p.interval === "one_time"));

  const startPurchase = (interval: CatalogInterval) => {
    if (!selected) return;
    const offer = resolveOfferForPlan(product, selected, interval);
    if (!offer) return;
    if (!ownership.mayOfferPurchase || ownership.isCurrentPlan) return;
    setPurchaseInterval(interval);
  };

  const purchaseOffer =
    selected && purchaseInterval ? resolveOfferForPlan(product, selected, purchaseInterval) : null;
  const canBuySelected =
    Boolean(selected) &&
    ownership.mayOfferPurchase &&
    !ownership.isCurrentPlan;

  return (
    <div className="space-y-4" data-product-store-plans>
      {capacity ? (
        <p className="text-sm text-[var(--app-text-muted)]">
          {labels.capacityUsed.replace("{used}", number.format(capacity.used)).replace("{total}", number.format(capacity.total))}
        </p>
      ) : null}
      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold">{labels.selectPlan}</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const monthPrice = plan.prices.find((p) => p.interval === "month");
            const yearPrice = plan.prices.find((p) => p.interval === "year");
            const oneTimePrice = plan.prices.find((p) => p.interval === "one_time");
            const savings = computeAnnualSavings(monthPrice?.amount, yearPrice?.amount);
            const savingsAmountText =
              savings && yearPrice
                ? formatCatalogPrice(savings.savingsMajor, yearPrice.currency, locale)
                : null;
            const savingsText =
              savingsAmountText
                ? labels.annualSavings.replace("{amount}", savingsAmountText)
                : null;
            const picked = selected?.id === plan.id;
            const isPopular = plan.id === popularId;
            return (
              <label
                key={plan.id}
                className={`relative flex min-h-11 min-w-0 cursor-pointer flex-col items-start gap-2 overflow-hidden rounded-xl border transition focus-within:ring-2 focus-within:ring-[var(--app-focus)] ${
                  picked
                    ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700"
                    : "border-[var(--app-border)] bg-[var(--app-card)]"
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name={radioName}
                  checked={picked}
                  onChange={() => setSelectedId(plan.id)}
                />
                <span className="flex w-full items-center justify-between gap-2 bg-[color:var(--app-primary)] px-4 py-3 text-white">
                  <span className="break-words text-base font-semibold">{plan.label}</span>
                  {isPopular ? (
                    <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">
                      {labels.featuredPlan}
                    </span>
                  ) : null}
                </span>
                <span className="flex w-full flex-col gap-2 px-4 pb-4 pt-1">
                  {product.currentPlanId === plan.id ? (
                    <span className="text-xs font-semibold text-emerald-900">{labels.currentPlan}</span>
                  ) : null}
                  {plan.quota ? <span className="text-lg font-semibold tabular-nums">{plan.quota}</span> : null}
                  {plan.quota && plan.quotaKind === "lifetime_total" ? (
                    <span className="text-sm">{labels.quotaTotal}</span>
                  ) : null}
                  {plan.quota &&
                  (plan.quotaKind === "monthly_renewing" || plan.annualRenewsQuotaMonthly) ? (
                    <span className="text-sm">{labels.quotaMonthly}</span>
                  ) : null}
                  {monthPrice ? (
                    <span className="block break-words text-xl font-semibold tabular-nums">
                      {formatCatalogPrice(monthPrice.amount, monthPrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.perMonth}
                      </span>
                    </span>
                  ) : null}
                  {yearPrice ? (
                    <span className="block break-words text-base font-semibold tabular-nums text-[var(--app-text)]">
                      {formatCatalogPrice(yearPrice.amount, yearPrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.perYear}
                      </span>
                    </span>
                  ) : null}
                  {oneTimePrice && !monthPrice && !yearPrice ? (
                    <span className="block break-words text-xl font-semibold tabular-nums">
                      {formatCatalogPrice(oneTimePrice.amount, oneTimePrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.oneTime}
                      </span>
                    </span>
                  ) : null}
                  {!monthPrice && !yearPrice && !oneTimePrice ? (
                    <span className="text-sm text-[var(--app-text-muted)]">{labels.priceUnavailable}</span>
                  ) : null}
                  {savingsText ? (
                    <span className="text-sm font-medium text-emerald-800">{savingsText}</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {selected && (ownership.lifetime || ownership.isCurrentPlan) ? (
        <p className="text-sm text-emerald-900" aria-live="polite">
          {labels.alreadyOwned}
        </p>
      ) : selected && canBuySelected ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" data-product-order-ctas>
          {oneTimeOnly ? (
            <button
              type="button"
              onClick={() => startPurchase("one_time")}
              disabled={!resolveOfferForPlan(product, selected, "one_time")}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
            >
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
              {labels.startPurchase}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => startPurchase("year")}
                disabled={!resolveOfferForPlan(product, selected, "year")}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
              >
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
                {labels.orderNowYear}
              </button>
              <button
                type="button"
                onClick={() => startPurchase("month")}
                disabled={!resolveOfferForPlan(product, selected, "month")}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[var(--app-primary)] bg-transparent px-4 font-semibold text-[var(--app-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
              >
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
                {labels.orderNowMonth}
              </button>
            </>
          )}
        </div>
      ) : selected ? (
        <p className="text-sm text-[var(--app-text-muted)]" aria-live="polite">
          {labels.purchaseClosed}
        </p>
      ) : null}

      {purchaseOffer && purchaseInterval && canBuySelected ? (
        <CatalogPurchaseModal
          open
          onClose={() => setPurchaseInterval(null)}
          product={{ ...product, prices: [purchaseOffer] }}
          title={title}
          description={description}
          labels={labels}
          locale={locale}
          initialInterval={purchaseInterval}
        />
      ) : null}
    </div>
  );
}
