"use client";

import type { CatalogDisplayPlan, CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { computeAnnualSavings } from "@/lib/app-portal/customer-catalog/annual-savings";
import {
  evaluateOwnershipPurchaseGuard,
  sortPlansWithFeaturedFirst,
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

const intervals = ["month", "year", "one_time"] as const;

export function ProductStorePlans({ product, title, description, labels, locale, initialInterval }: Props) {
  const radioName = useId();
  const plans: CatalogDisplayPlan[] = sortPlansWithFeaturedFirst(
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
  const available = intervals.filter((interval) => plans.some((plan) => plan.prices.some((price) => price.interval === interval)));
  const [chosenInterval, setChosenInterval] = useState<CatalogInterval | null>(initialInterval);
  const interval = chosenInterval && available.includes(chosenInterval) ? chosenInterval : available[0] ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [purchase, setPurchase] = useState(false);
  const selected = plans.find((plan) => plan.id === selectedId) ?? null;
  const selectedPrice = selected?.prices.find((price) => price.interval === interval);
  const eligibleOffers = selectedPrice ? product.prices.filter((price) =>
    price.offerId && price.interval === interval && price.amount === selectedPrice.amount && price.currency === selectedPrice.currency &&
    (product.plans?.length ? price.variantKey === selected?.id : price.offerId === selected?.id),
  ) : [];
  const selectedOffer = eligibleOffers.length === 1 ? eligibleOffers[0] : null;
  const ownership = evaluateOwnershipPurchaseGuard({
    product,
    selectedPlanId: selected?.id ?? null,
  });
  const canBuy =
    Boolean(selectedOffer) &&
    ownership.mayOfferPurchase &&
    !ownership.isCurrentPlan;

  if (product.lifetime) return <p className="text-sm">{labels.stateLifetime}</p>;
  if (!plans.length) return <p className="text-sm" role="status">{labels.priceUnavailable}</p>;

  const number = new Intl.NumberFormat(locale);
  const capacity = product.capacity;
  return (
    <div className="space-y-4" data-product-store-plans>
      {capacity ? (
        <p className="text-sm text-[var(--app-text-muted)]">
          {labels.capacityUsed.replace("{used}", number.format(capacity.used)).replace("{total}", number.format(capacity.total))}
        </p>
      ) : null}
      {available.length > 1 ? (
        <div role="group" aria-label={labels.intervalLabel} className="flex flex-wrap gap-2">
          {available.map((value) => (
            <button key={value} type="button" aria-pressed={value === interval}
              className={`min-h-11 rounded-lg border px-3 font-medium ${AppPremiumShell.focusRing} ${value === interval ? "border-emerald-700 bg-emerald-50 text-emerald-900" : "border-[var(--app-border)]"}`}
              onClick={() => { setChosenInterval(value); setSelectedId(null); }}>
              {value === "month" ? labels.monthly : value === "year" ? labels.yearly : labels.oneTime}
            </button>
          ))}
        </div>
      ) : null}
      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold">{labels.selectPlan}</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const price = plan.prices.find((option) => option.interval === interval);
            if (plan.prices.length && !price) return null;
            const amount = price ? formatCatalogPrice(price.amount, price.currency, locale) : null;
            const monthAmt = plan.prices.find((p) => p.interval === "month")?.amount;
            const yearAmt = plan.prices.find((p) => p.interval === "year")?.amount;
            const savings =
              interval === "year" && price?.interval === "year"
                ? computeAnnualSavings(monthAmt, yearAmt)
                : null;
            const savingsAmountText =
              savings && price
                ? formatCatalogPrice(savings.savingsMajor, price.currency, locale)
                : null;
            const savingsText =
              savingsAmountText
                ? labels.annualSavings.replace("{amount}", savingsAmountText)
                : null;
            const picked = selected?.id === plan.id;
            return (
              <label key={plan.id} className={`relative flex min-h-11 min-w-0 cursor-pointer flex-col items-start gap-2 rounded-xl border p-5 transition focus-within:ring-2 focus-within:ring-[var(--app-focus)] ${picked ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700" : "border-[var(--app-border)] bg-[var(--app-card)]"}`}>
                <input className="sr-only" type="radio" name={radioName} checked={picked} onChange={() => setSelectedId(plan.id)} />
                <span className="flex w-full items-center justify-between gap-2">
                  <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.modules"]} size={32} tone="accent" />
                  {picked ? <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} tone="success" /> : null}
                </span>
                <span className="break-words text-base font-semibold">{plan.label}</span>
                {plan.featured ? (
                  <span className="text-xs font-semibold text-[color:var(--app-primary)]">{labels.featuredPlan}</span>
                ) : null}
                {product.currentPlanId === plan.id ? <span className="text-xs font-semibold text-emerald-900">{labels.currentPlan}</span> : null}
                {plan.quota ? <span className="text-lg font-semibold tabular-nums">{plan.quota}</span> : null}
                {plan.quota && plan.quotaKind === "lifetime_total" ? <span className="text-sm">{labels.quotaTotal}</span> : null}
                {plan.quota && (plan.quotaKind === "monthly_renewing" || (price?.interval === "year" && plan.annualRenewsQuotaMonthly))
                  ? <span className="text-sm">{labels.quotaMonthly}</span> : null}
                <span className="mt-auto block break-words pt-2 text-xl font-semibold tabular-nums">
                  {amount ?? labels.priceUnavailable}
                </span>
                {amount && price ? (
                  <span className="text-sm text-[var(--app-text-muted)]">
                    {catalogIntervalLabel(price.interval, labels)}
                    {price.tax === "exclusive" ? ` · ${labels.taxExclusive}` : price.tax === "inclusive" ? ` · ${labels.taxInclusive}` : ""}
                  </span>
                ) : null}
                {savingsText ? (
                  <span className="text-sm font-medium text-emerald-800">{savingsText}</span>
                ) : null}
              </label>
            );
          })}
        </div>
      </fieldset>
      {selected ? (
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-4" aria-live="polite">
          <p className="text-sm font-semibold">{labels.orderSummary}</p>
          <p className="mt-1 break-words text-sm">{selected.label}</p>
          {selectedPrice ? <p className="tabular-nums text-sm">{formatCatalogPrice(selectedPrice.amount, selectedPrice.currency, locale)}</p> : null}
          {ownership.owned || ownership.lifetime || ownership.isCurrentPlan ? (
            <p className="mt-2 text-sm text-emerald-900">{labels.alreadyOwned}</p>
          ) : canBuy ? (
            <button type="button" onClick={() => setPurchase(true)}
              className={`mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white ${AppPremiumShell.focusRing}`}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.next"]} size={16} /> {labels.startPurchase}
            </button>
          ) : <p className="mt-2 text-sm text-[var(--app-text-muted)]">{labels.purchaseClosed}</p>}
        </div>
      ) : null}
      {purchase && canBuy && selectedOffer ? (
        <CatalogPurchaseModal open onClose={() => setPurchase(false)} product={{ ...product, prices: [selectedOffer] }}
          title={title} description={description} labels={labels} locale={locale} initialInterval={interval} />
      ) : null}
    </div>
  );
}
