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
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import { CatalogPurchaseModal } from "./CatalogPurchaseModal";
import { CatalogQuantitySelector } from "./CatalogQuantitySelector";
import {
  storePlanColsStyle,
  storePlanGridClass,
} from "@/lib/app-portal/customer-catalog/store-geometry";
import { useId, useState, type CSSProperties } from "react";

type Props = {
  product: CatalogProduct;
  title: string;
  description: string | null;
  labels: CustomerCatalogLabels;
  locale: string;
  initialInterval: CatalogInterval | null;
  /** Seller context — show prices/plans, never customer purchase actions. */
  sellerView?: boolean;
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
      (product.plans?.length ? price.variantKey === plan.id || !price.variantKey : price.offerId === plan.id),
  );
  return eligible.length === 1 ? eligible[0]! : null;
}

function isQuotePlan(plan: CatalogDisplayPlan): boolean {
  return plan.id.endsWith("_quote") || plan.prices.length === 0;
}

function supportsQuantityPurchase(productId: string): boolean {
  return (
    productId === "kompis_bedrift_extra_employee" ||
    productId === "extra_employee" ||
    productId === "kompis_web_extra_domain" ||
    productId === "extra_domain"
  );
}

export function ProductStorePlans({
  product,
  title,
  description,
  labels,
  locale,
  initialInterval: _storeInterval,
  sellerView = false,
}: Props) {
  void _storeInterval;
  const radioName = useId();
  const plans: CatalogDisplayPlan[] = sortPlansByPriceAscending(
    product.plans?.length
      ? product.plans.map((plan) =>
          plan.id.endsWith("_quote") || (plan.prices.length === 0 && plan.label === "Custom")
            ? { ...plan, label: labels.quotePlan }
            : plan,
        )
      : product.prices.map((price, index) => ({
          id: price.offerId ?? `price-${index}`,
          label: catalogIntervalLabel(price.interval, labels),
          quota: null,
          quotaKind: "none" as const,
          annualRenewsQuotaMonthly: false,
          prices: [{ ...price, tax: price.tax ?? "unknown" }],
        })),
  );
  const quantityEnabled = supportsQuantityPurchase(product.id);
  // Quantity add-ons are unit-priced — do not invent a “Popular” Standard card.
  const popularId = quantityEnabled
    ? null
    : resolvePopularPlanId(plans.filter((p) => !isQuotePlan(p)));
  const [selectedId, setSelectedId] = useState<string | null>(
    popularId ?? plans.find((p) => !isQuotePlan(p))?.id ?? plans[0]?.id ?? null,
  );
  const [purchaseInterval, setPurchaseInterval] = useState<CatalogInterval | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [quantityInterval, setQuantityInterval] = useState<CatalogInterval>("month");
  const selected = plans.find((plan) => plan.id === selectedId) ?? null;
  const ownership = evaluateOwnershipPurchaseGuard({
    product,
    selectedPlanId: selected?.id ?? null,
  });

  // Lifetime: still show public comparison; never offer purchase / never convert.
  const blockPurchase = product.lifetime || ownership.lifetime;
  if (!plans.length) return <p className="text-sm" role="status">{labels.priceUnavailable}</p>;

  const number = new Intl.NumberFormat(locale);
  const capacity = product.capacity;
  const oneTimeOnly = plans.every((plan) => plan.prices.length > 0 && plan.prices.every((p) => p.interval === "one_time"));
  const selectedIsQuote = selected ? isQuotePlan(selected) : false;

  const startPurchase = (interval: CatalogInterval) => {
    if (sellerView) return;
    if (!selected || blockPurchase || selectedIsQuote) return;
    const offer = resolveOfferForPlan(product, selected, interval);
    if (!offer) return;
    if (!ownership.mayOfferPurchase || ownership.isCurrentPlan) return;
    setPurchaseInterval(interval);
  };

  const purchaseOffer =
    selected && purchaseInterval && !blockPurchase
      ? resolveOfferForPlan(product, selected, purchaseInterval)
      : null;
  const canBuySelected =
    Boolean(selected) &&
    !blockPurchase &&
    !selectedIsQuote &&
    ownership.mayOfferPurchase &&
    !ownership.isCurrentPlan;
  const yearOfferReady = selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "year")) : false;
  const monthOfferReady = selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "month")) : false;
  const oneTimeOfferReady =
    selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "one_time")) : false;

  return (
    <div className="space-y-4" data-product-store-plans>
      {product.lifetime ? (
        <p className="text-sm font-medium text-emerald-900">{labels.stateLifetime}</p>
      ) : null}
      {capacity ? (
        <p className="text-sm text-[var(--app-text-muted)]">
          {labels.capacityUsed.replace("{used}", number.format(capacity.used)).replace("{total}", number.format(capacity.total))}
        </p>
      ) : null}
      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold" style={{ fontSize: 20 }}>{labels.selectPlan}</legend>
        <div
          className={storePlanGridClass(plans.length)}
          style={storePlanColsStyle(plans.length) as CSSProperties | undefined}
        >
          {plans.map((plan) => {
            const quote = isQuotePlan(plan);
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
                <span className="flex min-h-11 w-full items-center justify-between gap-2 bg-[color:var(--app-primary)] px-4 py-3 text-white">
                  <span className="break-words text-sm font-semibold xl:text-base">{plan.label}</span>
                  {isPopular ? (
                    <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">
                      {labels.featuredPlan}
                    </span>
                  ) : null}
                </span>
                <span className="flex w-full flex-col gap-2 p-4 pt-2">
                  {product.currentPlanId === plan.id ? (
                    <span className="text-xs font-semibold text-emerald-900">{labels.currentPlan}</span>
                  ) : null}
                  {plan.quota ? <span className="text-base font-semibold tabular-nums xl:text-lg">{plan.quota}</span> : null}
                  {plan.quota && plan.quotaKind === "lifetime_total" ? (
                    <span className="text-sm">{labels.quotaTotal}</span>
                  ) : null}
                  {plan.quota &&
                  (plan.quotaKind === "monthly_renewing" || plan.annualRenewsQuotaMonthly) ? (
                    <span className="text-sm">{labels.quotaMonthly}</span>
                  ) : null}
                  {quote ? (
                    <span className="block break-words text-lg font-semibold">{labels.quotePrice}</span>
                  ) : null}
                  {!quote && monthPrice ? (
                    <span className="block break-words text-lg font-semibold tabular-nums xl:text-xl">
                      {formatCatalogPrice(monthPrice.amount, monthPrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.perMonth}
                      </span>
                    </span>
                  ) : null}
                  {!quote && yearPrice ? (
                    <span className="block break-words text-sm font-semibold tabular-nums text-[var(--app-text)] xl:text-base">
                      {formatCatalogPrice(yearPrice.amount, yearPrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.perYear}
                      </span>
                    </span>
                  ) : null}
                  {!quote && oneTimePrice && !monthPrice && !yearPrice ? (
                    <span className="block break-words text-lg font-semibold tabular-nums xl:text-xl">
                      {formatCatalogPrice(oneTimePrice.amount, oneTimePrice.currency, locale)}
                      <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                        {labels.oneTime}
                      </span>
                    </span>
                  ) : null}
                  {!quote && !monthPrice && !yearPrice && !oneTimePrice ? (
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

      {quantityEnabled && selected && !selectedIsQuote ? (
        <div className="space-y-3">
          {selected.prices.some((p) => p.interval === "month") &&
          selected.prices.some((p) => p.interval === "year") ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={labels.intervalLabel}>
              {(["month", "year"] as const).map((iv) => (
                <button
                  key={iv}
                  type="button"
                  onClick={() => setQuantityInterval(iv)}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold ${
                    quantityInterval === iv
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-700"
                      : "border-[var(--app-border)] bg-[var(--app-card)]"
                  } ${AppPremiumShell.focusRing}`}
                >
                  {iv === "month" ? labels.monthly : labels.yearly}
                </button>
              ))}
            </div>
          ) : null}
          <CatalogQuantitySelector
            quantity={quantity}
            unitAmount={
              selected.prices.find((p) => p.interval === quantityInterval)?.amount ??
              selected.prices.find((p) => p.interval === "month")?.amount ??
              selected.prices[0]?.amount ??
              0
            }
            currency={
              selected.prices.find((p) => p.interval === quantityInterval)?.currency ??
              selected.prices[0]?.currency ??
              "NOK"
            }
            intervalLabel={quantityInterval === "year" ? labels.perYear : labels.perMonth}
            locale={locale}
            quantityLabel={labels.quantityLabel}
            subtotalTemplate={labels.quantitySubtotal}
            taxExclusive={labels.taxExclusive}
            onChange={setQuantity}
          />
          {labels.upgradeSuggestion && product.id.includes("employee") ? (
            <p className="text-sm text-[var(--app-text-muted)]">{labels.upgradeSuggestion}</p>
          ) : null}
        </div>
      ) : null}

      {sellerView ? (
        <p className="text-sm text-[var(--app-text-muted)]" data-seller-view-pricing="true">
          {labels.sellerPricingNote}
        </p>
      ) : selected && (blockPurchase || ownership.isCurrentPlan) ? (
        <p className="text-sm text-emerald-900" aria-live="polite">
          {labels.alreadyOwned}
        </p>
      ) : selected && selectedIsQuote ? (
        <div className="flex flex-col gap-2 sm:flex-row" data-product-order-ctas>
          <a
            href="/app/support"
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white ${AppPremiumShell.focusRing}`}
          >
            <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
            {labels.contactUsCta}
          </a>
        </div>
      ) : selected ? (
        <div className="space-y-2" data-product-order-ctas>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {oneTimeOnly ? (
              <button
                type="button"
                onClick={() => startPurchase("one_time")}
                disabled={!canBuySelected || !oneTimeOfferReady}
                className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
              >
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                {labels.startPurchase}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => startPurchase("year")}
                  disabled={!canBuySelected || !yearOfferReady}
                  className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
                >
                  <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                  {labels.orderNowYear}
                </button>
                <button
                  type="button"
                  onClick={() => startPurchase("month")}
                  disabled={!canBuySelected || !monthOfferReady}
                  className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-[var(--app-primary)] bg-transparent px-4 font-semibold text-[var(--app-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
                >
                  <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                  {labels.orderNowMonth}
                </button>
              </>
            )}
          </div>
          {!canBuySelected ? (
            <p className="text-sm text-[var(--app-text-muted)]" aria-live="polite">
              {labels.purchaseClosed}
            </p>
          ) : null}
        </div>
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
          quantity={quantityEnabled ? quantity : 1}
        />
      ) : null}
    </div>
  );
}
