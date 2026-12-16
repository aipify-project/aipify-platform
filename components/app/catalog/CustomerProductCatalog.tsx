import Link from "next/link";
import { AppProductStoreCard } from "./AppProductStoreCard";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  CUSTOMER_CATALOG_ROUTE,
  type CatalogCategory, type CatalogInterval, type CatalogProduct,
} from "@/lib/app-portal/customer-catalog/model";
import { catalogHref } from "@/lib/app-portal/customer-catalog/presentation";
import {
  resolveCatalogProductBenefits,
  resolveCatalogProductDescription,
  resolveCatalogProductTitle,
  resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { STORE_CARD_GRID_CLASS } from "@/lib/app-portal/customer-catalog/store-geometry";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";

export {
  resolveCatalogProductBenefits,
  resolveCatalogProductDescription,
  resolveCatalogProductTitle,
  resolveDependencyProductLabel,
};

type Props = {
  labels: CustomerCatalogLabels;
  locale: string;
  categories: CatalogCategory[];
  products: CatalogProduct[];
  activeCategory: string;
  interval: CatalogInterval | null;
  showIntervalToggle: boolean;
  billingUnavailable: boolean;
  licenseStatus?: string | null;
};

const categoryIcons = {
  all: AIPIFY_PRODUCT_ICONS["product.store"],
  mine: AIPIFY_PRODUCT_ICONS["product.license"],
  kompis: AIPIFY_APP_ICONS["comm.messages"],
  sales_growth: AIPIFY_APP_ICONS["sales.revenue"],
  booking_rental: AIPIFY_PRODUCT_ICONS["product.generic"],
  addons: AIPIFY_PRODUCT_ICONS["product.modules"],
} as const;

function categoryLabel(category: CatalogCategory, labels: CustomerCatalogLabels): string {
  return category.labelKey ? labels[category.labelKey] : category.label ?? labels.otherCategory;
}

const controlClass = `inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${AppPremiumShell.focusRing}`;
const selected = "border-emerald-700 bg-emerald-50 text-emerald-900";
const unselected = "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-text)]";

export function CustomerProductCatalog({
  labels, locale, categories, products, activeCategory, interval, showIntervalToggle, billingUnavailable,
  licenseStatus = null,
}: Props) {
  return (
    <div className="min-w-0 space-y-6">
      {billingUnavailable ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4">
          <AipifyStatusBadge status="status.unknown" label={labels.billingUnavailable} />
          <form action={CUSTOMER_CATALOG_ROUTE} method="get">
            {activeCategory !== "all" ? <input type="hidden" name="category" value={activeCategory} /> : null}
            {interval ? <input type="hidden" name="interval" value={interval} /> : null}
            <button type="submit" className={`${controlClass} ${unselected}`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.retry"]} size={16} /> {labels.retry}
            </button>
          </form>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <nav aria-label={labels.categoriesLabel} className="min-w-0">
          <ul className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={catalogHref({ category: category.id, interval })}
                  aria-current={category.id === activeCategory ? "page" : undefined}
                  className={`${controlClass} ${category.id === activeCategory ? selected : unselected}`}>
                  <AipifyIcon icon={Object.hasOwn(categoryIcons, category.id) ? categoryIcons[category.id as keyof typeof categoryIcons] : AIPIFY_PRODUCT_ICONS["product.generic"]} size={16} />
                  {categoryLabel(category, labels)}
                  {!billingUnavailable ? <span className="text-xs tabular-nums">{category.count}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {showIntervalToggle && interval ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={labels.intervalLabel}>
            {(["month", "year"] as const).map((value) => (
              <Link key={value} href={catalogHref({ category: activeCategory, interval: value })}
                aria-current={interval === value ? "page" : undefined}
                className={`${controlClass} ${interval === value ? selected : unselected}`}>
                {value === "month" ? labels.monthly : labels.yearly}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      {products.length ? (
        <div className={STORE_CARD_GRID_CLASS} data-product-store-grid="global-v1">
          {products.map((product) => (
            <AppProductStoreCard key={product.id} product={product}
              title={resolveCatalogProductTitle(product, labels)}
              description={resolveCatalogProductDescription(product, labels, locale)}
              benefits={resolveCatalogProductBenefits(product, labels, locale)}
              labels={labels} locale={locale} interval={interval}
              detailsHref={catalogHref({ category: activeCategory, interval, product: product.id })}
              pricingHref={`${catalogHref({ category: activeCategory, interval, product: product.id })}#plans`}
              licenseStatus={licenseStatus}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-5" role="status">
          <p className="text-sm font-semibold">{billingUnavailable ? labels.billingUnavailable : labels.emptyTitle}</p>
          {billingUnavailable ? null : <p className="mt-1 text-sm text-[var(--app-text-muted)]">{labels.emptyDescription}</p>}
        </div>
      )}
    </div>
  );
}
