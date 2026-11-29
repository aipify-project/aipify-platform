"use client";

import { CatalogPurchaseModal } from "@/components/app/catalog/CatalogPurchaseModal";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type {
  CatalogCategory,
  CatalogInterval,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
} from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { Check, CircleHelp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

type CustomerProductCatalogProps = {
  labels: CustomerCatalogLabels;
  locale: string;
  categories: CatalogCategory[];
  products: CatalogProduct[];
  activeCategory: string;
  interval: CatalogInterval | null;
  showIntervalToggle: boolean;
  expandedProductId: string | null;
  billingUnavailable: boolean;
};

function catalogHref(input: {
  category: string;
  interval: CatalogInterval | null;
  expanded: string | null;
}): string {
  const params = new URLSearchParams();
  if (input.category && input.category !== "all") params.set("category", input.category);
  if (input.interval) params.set("interval", input.interval);
  if (input.expanded) params.set("features", input.expanded);
  const query = params.toString();
  return query ? `${CUSTOMER_CATALOG_ROUTE}?${query}` : CUSTOMER_CATALOG_ROUTE;
}

function categoryLabel(category: CatalogCategory, labels: CustomerCatalogLabels): string {
  if (category.labelKey === "all") return labels.all;
  if (category.labelKey === "kompis") return labels.kompis;
  if (category.labelKey === "salesGrowth") return labels.salesGrowth;
  if (category.labelKey === "voice") return labels.voice;
  if (category.labelKey === "addons") return labels.addons;
  return category.label ?? labels.otherCategory;
}

function productTitle(product: CatalogProduct, labels: CustomerCatalogLabels): string {
  if (product.titleKey === "kompisWeb") return labels.kompisWebTitle;
  if (product.titleKey === "kompisBedrift") return labels.kompisBedriftTitle;
  return product.title ?? labels.otherCategory;
}

function productDescription(product: CatalogProduct, labels: CustomerCatalogLabels): string | null {
  if (product.descriptionKey === "kompisWeb") return labels.kompisWebDescription;
  if (product.descriptionKey === "kompisBedrift") return labels.kompisBedriftDescription;
  return product.description;
}

function stateLabel(state: CatalogProductState, lifetime: boolean, labels: CustomerCatalogLabels): string {
  if (state === "active" && lifetime) return labels.stateLifetime;
  if (state === "active") return labels.stateActive;
  if (state === "not_licensed") return labels.stateNotLicensed;
  if (state === "coming_later") return labels.stateComingLater;
  return labels.stateUnknown;
}

function formatPrice(price: CatalogPrice, locale: string): string | null {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: price.currency,
      maximumFractionDigits: Number.isInteger(price.amount) ? 0 : 2,
    }).format(price.amount);
  } catch {
    return null;
  }
}

function priceForInterval(product: CatalogProduct, interval: CatalogInterval): CatalogPrice | null {
  return product.prices.find((price) => price.interval === interval) ?? null;
}

function LicenseStatus({
  state,
  lifetime,
  labels,
}: {
  state: CatalogProductState;
  lifetime: boolean;
  labels: CustomerCatalogLabels;
}) {
  const label = stateLabel(state, lifetime, labels);
  if (state === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
        <Check className="size-4 shrink-0" aria-hidden strokeWidth={2.5} />
        {label}
      </span>
    );
  }
  if (state === "unknown") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--app-text-muted)]">
        <CircleHelp className="size-4 shrink-0" aria-hidden />
        {label}
      </span>
    );
  }
  return <span className="text-sm font-medium text-[var(--app-text-muted)]">{label}</span>;
}

export function CustomerProductCatalog({
  labels,
  locale,
  categories,
  products,
  activeCategory,
  interval,
  showIntervalToggle,
  expandedProductId,
  billingUnavailable,
}: CustomerProductCatalogProps) {
  const [purchaseProductId, setPurchaseProductId] = useState<string | null>(null);
  const purchaseProduct = useMemo(
    () => products.find((product) => product.id === purchaseProductId) ?? null,
    [products, purchaseProductId]
  );

  return (
    <div className="space-y-5">
      {billingUnavailable ? (
        <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-sm text-[var(--app-text)]">
          {labels.billingUnavailable}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label={labels.categoriesLabel} className="min-w-0">
          <ul className="flex gap-1 overflow-x-auto pb-1">
            {categories.map((category) => {
              const active = category.id === activeCategory;
              return (
                <li key={category.id} className="shrink-0">
                  <Link
                    href={catalogHref({ category: category.id, interval, expanded: null })}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium ${AppPremiumShell.focusRing} ${
                      active
                        ? "bg-[var(--app-primary)] text-white shadow-sm"
                        : "bg-[var(--app-soft-surface)] text-[var(--app-text-muted)] hover:bg-[var(--app-primary-soft)] hover:text-[var(--app-primary)]"
                    }`}
                  >
                    {categoryLabel(category, labels)}
                    <span className={`text-xs ${active ? "text-white/80" : "opacity-70"}`}>
                      {category.count}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {showIntervalToggle && interval ? (
          <div
            className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] p-1"
            role="group"
            aria-label={labels.intervalLabel}
          >
            {(["month", "year"] as const).map((value) => (
              <Link
                key={value}
                href={catalogHref({ category: activeCategory, interval: value, expanded: expandedProductId })}
                aria-current={interval === value ? "page" : undefined}
                className={`inline-flex min-h-9 items-center rounded-[calc(var(--app-radius-md)-2px)] px-3.5 text-sm font-medium ${AppPremiumShell.focusRing} ${
                  interval === value
                    ? "bg-[var(--app-primary)] text-white"
                    : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                }`}
              >
                {value === "month" ? labels.monthly : labels.yearly}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {products.length === 0 ? (
        <div className="rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-5 py-6">
          <p className="text-sm text-[var(--app-text)]">{labels.emptyTitle}</p>
          <p className="mt-1 text-sm text-[var(--app-text-muted)]">{labels.emptyDescription}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => {
            const monthPrice = priceForInterval(product, "month");
            const yearPrice = priceForInterval(product, "year");
            const monthFormatted = monthPrice ? formatPrice(monthPrice, locale) : null;
            const yearFormatted = yearPrice ? formatPrice(yearPrice, locale) : null;
            const visiblePrices = [
              monthFormatted && monthPrice
                ? { label: labels.monthly, amount: monthFormatted, period: labels.perMonth }
                : null,
              yearFormatted && yearPrice
                ? { label: labels.yearly, amount: yearFormatted, period: labels.perYear }
                : null,
            ].filter(Boolean) as Array<{ label: string; amount: string; period: string }>;
            const expanded = expandedProductId === product.id && product.features.length > 0;
            const description = productDescription(product, labels);
            const title = productTitle(product, labels);
            const previewFeatures = product.features.slice(0, 3);
            const canPurchase = product.checkoutEnabled && product.prices.some((price) => Boolean(price.offerId));

            return (
              <article
                key={product.id}
                className="flex h-full flex-col overflow-hidden rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] shadow-[var(--app-shadow-card)]"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[var(--app-soft-surface)]">
                  {product.imagePath ? (
                    <Image
                      src={product.imagePath}
                      alt={title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 bg-[linear-gradient(145deg,var(--app-soft-surface)_0%,var(--app-card)_55%,var(--app-border)_100%)]"
                      aria-hidden
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-base font-semibold tracking-tight text-[var(--app-text)]">{title}</h2>
                    <LicenseStatus state={product.state} lifetime={product.lifetime} labels={labels} />
                  </div>

                  {description ? (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--app-text-muted)]">
                      {description}
                    </p>
                  ) : null}

                  {product.dependsOnProductKeys.length > 0 ? (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--app-text-muted)]">
                      {labels.requiresProduct}: {product.dependsOnProductKeys.join(", ")}
                    </p>
                  ) : null}

                  {previewFeatures.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 text-sm text-[var(--app-text-muted)]">
                      {previewFeatures.map((feature) => (
                        <li key={feature} className="flex gap-2">
                          <Check
                            aria-hidden
                            className="mt-0.5 size-3.5 shrink-0 text-[var(--app-primary)]"
                            strokeWidth={2.5}
                          />
                          <span className="line-clamp-1">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {product.features.length > 3 ? (
                    <Link
                      href={catalogHref({
                        category: activeCategory,
                        interval,
                        expanded: expanded ? null : product.id,
                      })}
                      className={`mt-2 inline-flex min-h-9 items-center text-sm font-medium text-[var(--app-primary)] ${AppPremiumShell.focusRing}`}
                    >
                      {expanded ? labels.hideFeatures : labels.seeAllFeatures}
                    </Link>
                  ) : null}

                  {expanded ? (
                    <ul className="mt-2 space-y-1.5 text-sm text-[var(--app-text-muted)]">
                      {product.features.slice(3).map((feature) => (
                        <li key={feature} className="flex gap-2">
                          <Check
                            aria-hidden
                            className="mt-0.5 size-3.5 shrink-0 text-[var(--app-primary)]"
                            strokeWidth={2.5}
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-4 space-y-2" aria-label={labels.intervalLabel}>
                    {visiblePrices.length > 0 ? (
                      <div className={`grid gap-2 ${visiblePrices.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                        {visiblePrices.map((price) => (
                          <div
                            key={price.label}
                            className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2.5"
                          >
                            <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
                              {price.label}
                            </p>
                            <p className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--app-text)]">
                              {price.amount}
                            </p>
                            <p className="text-xs text-[var(--app-text-muted)]">
                              {price.period} · {labels.taxExclusive}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : product.state === "active" ? null : (
                      <p className="rounded-[var(--app-radius-md)] border border-dashed border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-3 text-sm text-[var(--app-text-muted)]">
                        {labels.priceUnavailable}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto pt-5">
                    {product.openHref ? (
                      <Link
                        href={product.openHref}
                        className={`inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
                      >
                        {product.state === "active" ? labels.manageProduct : labels.openProduct}
                      </Link>
                    ) : canPurchase ? (
                      <button
                        type="button"
                        onClick={() => setPurchaseProductId(product.id)}
                        className={`inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
                      >
                        {labels.startPurchase}
                      </button>
                    ) : (
                      <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-center text-sm text-[var(--app-text-muted)]">
                        {labels.purchaseClosed}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {purchaseProduct ? (
        <CatalogPurchaseModal
          open
          onClose={() => setPurchaseProductId(null)}
          product={purchaseProduct}
          title={productTitle(purchaseProduct, labels)}
          description={productDescription(purchaseProduct, labels)}
          labels={labels}
          locale={locale}
          initialInterval={interval}
        />
      ) : null}
    </div>
  );
}
