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
import {
  capacityFamilyFromProductId,
  localizeCapacityLabel,
} from "@/lib/product-catalog/capacity-label-i18n";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AppLayoutClasses } from "@/lib/design/app-layout";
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
    productId === "extra_domain" ||
    productId === "faq_space_pack" ||
    productId === "product_space_pack"
  );
}

/** Many-package families use a compact selectable table instead of large cards. */
function useCompactPricingTable(planCount: number): boolean {
  return planCount >= 6;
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
  const capacityFamily = capacityFamilyFromProductId(product.id);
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
  const compactTable = useCompactPricingTable(plans.length);
  const popularId = quantityEnabled
    ? null
    : resolvePopularPlanId(plans.filter((p) => !isQuotePlan(p)));
  const [selectedId, setSelectedId] = useState<string | null>(
    popularId ?? plans.find((p) => !isQuotePlan(p))?.id ?? plans[0]?.id ?? null,
  );
  const [purchaseInterval, setPurchaseInterval] = useState<CatalogInterval | null>(null);
  const [quantity, setQuantity] = useState(1);

  const oneTimeOnly = plans.every(
    (plan) => plan.prices.length > 0 && plan.prices.every((p) => p.interval === "one_time"),
  );
  const hasMonthYear = plans.some((p) => p.prices.some((x) => x.interval === "month" || x.interval === "year"));
  const [billingInterval, setBillingInterval] = useState<CatalogInterval>(() => {
    if (oneTimeOnly) return "one_time";
    return "month";
  });

  const selected = plans.find((plan) => plan.id === selectedId) ?? null;
  const ownership = evaluateOwnershipPurchaseGuard({
    product,
    selectedPlanId: selected?.id ?? null,
  });
  const blockPurchase = product.lifetime || ownership.lifetime;
  const number = new Intl.NumberFormat(locale);
  const capacity = product.capacity;
  const selectedIsQuote = selected ? isQuotePlan(selected) : false;

  const activeInterval: CatalogInterval = oneTimeOnly
    ? "one_time"
    : billingInterval === "year"
      ? "year"
      : "month";

  const startPurchase = (interval: CatalogInterval) => {
    if (sellerView) return;
    if (!selected || blockPurchase || selectedIsQuote) return;
    const offer = resolveOfferForPlan(product, selected, interval);
    if (!offer) return;
    if (!ownership.mayOfferPurchase || ownership.isCurrentPlan) return;
    setBillingInterval(interval === "one_time" ? billingInterval : interval);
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
  const monthOfferReady =
    selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "month")) : false;
  const yearOfferReady =
    selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "year")) : false;
  const oneTimeOfferReady =
    selected && !selectedIsQuote ? Boolean(resolveOfferForPlan(product, selected, "one_time")) : false;
  const offerReady = selected && !selectedIsQuote
    ? Boolean(resolveOfferForPlan(product, selected, activeInterval))
    : false;

  const selectedPrice = selected?.prices.find((p) => p.interval === activeInterval) ?? null;
  const monthPrice = selected?.prices.find((p) => p.interval === "month") ?? null;
  const yearPrice = selected?.prices.find((p) => p.interval === "year") ?? null;
  const savings = computeAnnualSavings(monthPrice?.amount, yearPrice?.amount);
  const unitAmount = selectedPrice?.amount ?? 0;
  const lineTotal = unitAmount * (quantityEnabled ? quantity : 1);
  const totalLabel =
    selectedPrice && !selectedIsQuote
      ? formatCatalogPrice(lineTotal, selectedPrice.currency, locale)
      : null;

  const effectiveMonthly =
    activeInterval === "year" && yearPrice
      ? formatCatalogPrice(yearPrice.amount / 12, yearPrice.currency, locale)
      : null;

  const savingsAmountText =
    savings && yearPrice
      ? formatCatalogPrice(savings.savingsMajor, yearPrice.currency, locale)
      : null;
  const savingsText = savingsAmountText
    ? labels.annualSavings.replace("{amount}", savingsAmountText)
    : null;

  if (!plans.length) return <p className="text-sm" role="status">{labels.priceUnavailable}</p>;

  function quotaText(plan: CatalogDisplayPlan): string | null {
    return localizeCapacityLabel(plan.quota, locale, capacityFamily);
  }

  function planPriceForInterval(plan: CatalogDisplayPlan, interval: CatalogInterval) {
    return plan.prices.find((p) => p.interval === interval) ?? null;
  }

  return (
    <div className="space-y-4" data-product-store-plans data-pricing-layout={compactTable ? "table" : "cards"}>
      {product.lifetime ? (
        <p className="text-sm font-medium text-emerald-900">{labels.stateLifetime}</p>
      ) : null}
      {capacity ? (
        <p className="text-sm text-[var(--app-text-muted)]">
          {labels.capacityUsed
            .replace("{used}", number.format(capacity.used))
            .replace("{total}", number.format(capacity.total))}
        </p>
      ) : null}

      {!oneTimeOnly && hasMonthYear ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={labels.intervalLabel}>
          {(["month", "year"] as const).map((iv) => (
            <button
              key={iv}
              type="button"
              onClick={() => setBillingInterval(iv)}
              className={`inline-flex min-h-12 items-center rounded-lg border px-4 text-sm font-semibold ${
                billingInterval === iv
                  ? "border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-700"
                  : "border-[var(--app-border)] bg-[var(--app-card)]"
              } ${AppPremiumShell.focusRing}`}
            >
              {iv === "month" ? labels.monthly : labels.yearly}
            </button>
          ))}
        </div>
      ) : null}

      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold" style={{ fontSize: 20 }}>
          {labels.selectPlan}
        </legend>

        {compactTable ? (
          <div className={`${AppLayoutClasses.card} overflow-x-auto`}>
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--app-border)] text-[var(--app-text-muted)]">
                  <th scope="col" className="px-3 py-2 font-medium">
                    {labels.packageColumn}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {labels.capacityColumn}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {labels.priceColumn}
                  </th>
                  {activeInterval === "year" ? (
                    <th scope="col" className="px-3 py-2 font-medium">
                      {labels.annualSavingsColumn}
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => {
                  const quote = isQuotePlan(plan);
                  const picked = selected?.id === plan.id;
                  const price = planPriceForInterval(plan, activeInterval);
                  const yPrice = planPriceForInterval(plan, "year");
                  const mPrice = planPriceForInterval(plan, "month");
                  const rowSavings = computeAnnualSavings(mPrice?.amount, yPrice?.amount);
                  const capacity = quotaText(plan);
                  return (
                    <tr
                      key={plan.id}
                      className={`cursor-pointer border-t border-[var(--app-border)] ${
                        picked ? "bg-emerald-50 outline outline-1 outline-emerald-700" : ""
                      }`}
                      onClick={() => setSelectedId(plan.id)}
                    >
                      <td className="px-3 py-3">
                        <label className="flex cursor-pointer items-center gap-2 font-semibold">
                          <input
                            className="sr-only"
                            type="radio"
                            name={radioName}
                            checked={picked}
                            onChange={() => setSelectedId(plan.id)}
                          />
                          <span className="rounded-md bg-[color:var(--app-primary)] px-2 py-1 text-xs text-white">
                            {plan.label}
                          </span>
                        </label>
                      </td>
                      <td className="px-3 py-3 text-[var(--app-text-secondary)]">
                        {capacity ?? labels.priceUnavailable}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {quote
                          ? labels.quotePrice
                          : price
                            ? formatCatalogPrice(price.amount, price.currency, locale)
                            : labels.priceUnavailable}
                      </td>
                      {activeInterval === "year" ? (
                        <td className="px-3 py-3 text-emerald-800">
                          {rowSavings && yPrice
                            ? (() => {
                                const amt = formatCatalogPrice(
                                  rowSavings.savingsMajor,
                                  yPrice.currency,
                                  locale,
                                );
                                return amt
                                  ? labels.annualSavings.replace("{amount}", amt)
                                  : null;
                              })()
                            : null}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className={storePlanGridClass(plans.length)}
            style={storePlanColsStyle(plans.length) as CSSProperties | undefined}
          >
            {plans.map((plan) => {
              const quote = isQuotePlan(plan);
              const month = plan.prices.find((p) => p.interval === "month");
              const year = plan.prices.find((p) => p.interval === "year");
              const oneTimePrice = plan.prices.find((p) => p.interval === "one_time");
              const displayPrice =
                activeInterval === "year"
                  ? year
                  : activeInterval === "one_time"
                    ? oneTimePrice
                    : month ?? oneTimePrice;
              const planSavings = computeAnnualSavings(month?.amount, year?.amount);
              const planSavingsAmount =
                planSavings && year
                  ? formatCatalogPrice(planSavings.savingsMajor, year.currency, locale)
                  : null;
              const planSavingsText = planSavingsAmount
                ? labels.annualSavings.replace("{amount}", planSavingsAmount)
                : null;
              const picked = selected?.id === plan.id;
              const isPopular = plan.id === popularId;
              const capacityLabel = quotaText(plan);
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
                    {capacityLabel ? (
                      <span className="text-base font-semibold tabular-nums xl:text-lg">{capacityLabel}</span>
                    ) : null}
                    {capacityLabel && plan.quotaKind === "lifetime_total" ? (
                      <span className="text-sm">{labels.quotaTotal}</span>
                    ) : null}
                    {capacityLabel &&
                    (plan.quotaKind === "monthly_renewing" || plan.annualRenewsQuotaMonthly) ? (
                      <span className="text-sm">{labels.quotaMonthly}</span>
                    ) : null}
                    {quote ? (
                      <span className="block break-words text-lg font-semibold">{labels.quotePrice}</span>
                    ) : null}
                    {!quote && displayPrice ? (
                      <span className="block break-words text-lg font-semibold tabular-nums xl:text-xl">
                        {formatCatalogPrice(displayPrice.amount, displayPrice.currency, locale)}
                        <span className="ml-1 text-sm font-medium text-[var(--app-text-muted)]">
                          {activeInterval === "year"
                            ? labels.perYear
                            : activeInterval === "one_time"
                              ? labels.oneTime
                              : labels.perMonth}
                        </span>
                      </span>
                    ) : null}
                    {!quote && activeInterval === "year" && year && month ? (
                      <span className="text-sm text-[var(--app-text-muted)]">
                        {formatCatalogPrice(year.amount / 12, year.currency, locale)} {labels.perMonth}
                      </span>
                    ) : null}
                    {!quote && !displayPrice ? (
                      <span className="text-sm text-[var(--app-text-muted)]">{labels.priceUnavailable}</span>
                    ) : null}
                    {planSavingsText && activeInterval === "year" ? (
                      <span className="text-sm font-medium text-emerald-800">{planSavingsText}</span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {quantityEnabled && selected && !selectedIsQuote ? (
        <div className="space-y-3">
          <CatalogQuantitySelector
            quantity={quantity}
            unitAmount={unitAmount}
            currency={selectedPrice?.currency ?? "NOK"}
            intervalLabel={
              activeInterval === "year"
                ? labels.perYear
                : activeInterval === "one_time"
                  ? labels.oneTime
                  : labels.perMonth
            }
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
      ) : (
        <>
          {selected && totalLabel && !selectedIsQuote ? (
            <div className="space-y-1 text-sm" data-order-total>
              <p className="font-semibold tabular-nums text-[var(--app-text)]">
                {labels.orderTotal.replace("{amount}", totalLabel)}
              </p>
              <p className="text-[var(--app-text-muted)]">{labels.taxExclusive}</p>
              {effectiveMonthly && activeInterval === "year" ? (
                <p className="text-[var(--app-text-muted)]">
                  {effectiveMonthly} {labels.perMonth}
                </p>
              ) : null}
              {savingsText && activeInterval === "year" ? (
                <p className="font-medium text-emerald-800">{savingsText}</p>
              ) : null}
            </div>
          ) : null}

          {selected && (blockPurchase || ownership.isCurrentPlan) ? (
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
          ) : selected && !product.checkoutEnabled ? (
            <p className="text-sm text-[var(--app-text-muted)]" aria-live="polite">
              {labels.purchaseClosed}
            </p>
          ) : selected ? (
            <div className="space-y-2" data-product-order-ctas>
              {oneTimeOnly ? (
                <button
                  type="button"
                  onClick={() => startPurchase("one_time")}
                  disabled={!canBuySelected || !oneTimeOfferReady}
                  className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
                >
                  <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                  {labels.orderNow}
                </button>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => startPurchase("month")}
                    disabled={!canBuySelected || !monthOfferReady}
                    className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
                  >
                    <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                    {labels.orderNowMonth}
                  </button>
                  <button
                    type="button"
                    onClick={() => startPurchase("year")}
                    disabled={!canBuySelected || !yearOfferReady}
                    className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--app-primary)] bg-white px-4 font-semibold text-[var(--app-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${AppPremiumShell.focusRing}`}
                  >
                    <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.cart"]} size={16} />
                    {labels.orderNowYear}
                  </button>
                </div>
              )}
              {!canBuySelected || (!offerReady && !monthOfferReady && !yearOfferReady && !oneTimeOfferReady) ? (
                <p className="text-sm text-[var(--app-text-muted)]" aria-live="polite">
                  {labels.purchaseClosed}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}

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
