"use client";

import { AppProductInfoModal } from "@/components/app/catalog/AppProductInfoModal";
import { AppProductStoreCard } from "@/components/app/catalog/AppProductStoreCard";
import { CatalogPurchaseModal } from "@/components/app/catalog/CatalogPurchaseModal";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type {
  CatalogCategory,
  CatalogInterval,
  CatalogProduct,
} from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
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

/** Prefer Core-published title; fall back to approved locale labels by product family. */
export function resolveCatalogProductTitle(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string {
  if (product.title && product.title.trim().length > 0) return product.title.trim();
  if (product.titleKey === "kompisWeb") return labels.kompisWebTitle;
  if (product.titleKey === "kompisBedrift") return labels.kompisBedriftTitle;
  if (product.titleKey === "salesPartner") return labels.salesPartnerTitle;
  if (product.titleKey === "designPack") return labels.designPackTitle;
  return labels.otherCategory;
}

export function resolveCatalogProductDescription(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string | null {
  if (product.description && product.description.trim().length > 0) {
    return product.description.trim();
  }
  if (product.descriptionKey === "kompisWeb") return labels.kompisWebDescription;
  if (product.descriptionKey === "kompisBedrift") return labels.kompisBedriftDescription;
  if (product.descriptionKey === "salesPartner") return labels.salesPartnerDescription;
  if (product.descriptionKey === "designPack") return labels.designPackDescription;
  return null;
}

function resolveCatalogProductBenefits(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string[] {
  if (product.features.length > 0) return product.features;
  if (product.titleKey === "kompisWeb") return labels.kompisWebBenefits;
  if (product.titleKey === "kompisBedrift") return labels.kompisBedriftBenefits;
  if (product.titleKey === "salesPartner") return labels.salesPartnerBenefits;
  if (product.titleKey === "designPack") return labels.designPackBenefits;
  return [];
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
  const [infoProductId, setInfoProductId] = useState<string | null>(
    expandedProductId && products.some((p) => p.id === expandedProductId)
      ? expandedProductId
      : null,
  );

  const purchaseProduct = useMemo(
    () => products.find((product) => product.id === purchaseProductId) ?? null,
    [products, purchaseProductId],
  );
  const infoProduct = useMemo(
    () => products.find((product) => product.id === infoProductId) ?? null,
    [products, infoProductId],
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
                href={catalogHref({
                  category: activeCategory,
                  interval: value,
                  expanded: infoProductId,
                })}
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
        <div
          className="grid auto-rows-fr grid-cols-1 gap-4 min-[600px]:grid-cols-2 min-[900px]:grid-cols-3 min-[1200px]:grid-cols-4"
          data-product-store-grid="global-v1"
        >
          {products.map((product) => {
            const title = resolveCatalogProductTitle(product, labels);
            const description = resolveCatalogProductDescription(product, labels);
            const benefits = resolveCatalogProductBenefits(product, labels);
            return (
              <AppProductStoreCard
                key={product.id}
                product={product}
                title={title}
                description={description}
                benefits={benefits}
                labels={labels}
                locale={locale}
                interval={interval}
                onStartPurchase={() => setPurchaseProductId(product.id)}
                onOpenInfo={() => setInfoProductId(product.id)}
              />
            );
          })}
        </div>
      )}

      {infoProduct ? (
        <AppProductInfoModal
          open
          onClose={() => setInfoProductId(null)}
          product={infoProduct}
          title={resolveCatalogProductTitle(infoProduct, labels)}
          description={resolveCatalogProductDescription(infoProduct, labels)}
          benefits={resolveCatalogProductBenefits(infoProduct, labels)}
          labels={{
            productInfo: labels.productInfo,
            closePurchase: labels.closePurchase,
            includedHeading: labels.includedHeading,
            manageProduct: labels.manageProduct,
            openProduct: labels.openProduct,
            startPurchase: labels.startPurchase,
            purchaseClosed: labels.purchaseClosed,
          }}
          onBuy={() => setPurchaseProductId(infoProduct.id)}
        />
      ) : null}

      {purchaseProduct ? (
        <CatalogPurchaseModal
          open
          onClose={() => setPurchaseProductId(null)}
          product={purchaseProduct}
          title={resolveCatalogProductTitle(purchaseProduct, labels)}
          description={resolveCatalogProductDescription(purchaseProduct, labels)}
          labels={labels}
          locale={locale}
          initialInterval={interval}
        />
      ) : null}
    </div>
  );
}
