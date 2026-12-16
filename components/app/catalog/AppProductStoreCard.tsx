import Link from "next/link";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { CatalogAvailabilityBadge } from "./CatalogAvailabilityBadge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { catalogIntervalLabel, formatCatalogPrice } from "@/lib/app-portal/customer-catalog/presentation";
import { resolveDependencyProductLabel } from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { STORE_MEDIA_ASPECT_CLASS } from "@/lib/app-portal/customer-catalog/store-geometry";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS, resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";

const actionClass = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${AppPremiumShell.focusRing}`;
const primaryClass = `${actionClass} bg-[var(--app-primary)] text-white hover:opacity-95`;

type Props = {
  product: CatalogProduct;
  title: string;
  description: string | null;
  benefits: string[];
  labels: CustomerCatalogLabels;
  locale: string;
  interval: CatalogInterval | null;
  detailsHref: string;
  /** Kept for call-site compatibility; sales cards use one primary CTA only. */
  pricingHref: string;
  /** Workspace license service status for paused/expired accuracy. */
  licenseStatus?: string | null;
};

/**
 * Premium Enterprise APP Product Store card.
 * Shared commercial-v2 family — one primary CTA to sales detail.
 * Geometry: 2.15:1 media, 16px padding, price + CTA anchored bottom.
 */
export function AppProductStoreCard({
  product, title, description, benefits, labels, locale, interval, detailsHref, pricingHref, licenseStatus = null,
}: Props) {
  void pricingHref;
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  const preferredInterval = interval ?? "month";
  const priceOptions = product.prices.filter((price) => price.interval === preferredInterval);
  const pool = priceOptions.length > 0 ? priceOptions : product.prices;
  const sorted = [...pool].sort((a, b) => a.amount - b.amount);
  const displayedPrice = sorted[0] ?? null;
  const multiPrice = sorted.length > 1 || Boolean(product.plans && product.plans.length > 1);
  const priceText = displayedPrice
    ? formatCatalogPrice(displayedPrice.amount, displayedPrice.currency, locale)
    : null;
  const lifetime = product.state === "active" && product.lifetime;
  const showPlans = product.prices.length > 1 || Boolean(product.plans?.length);
  const ctaLabel = labels.seeProductAndPrices || labels.selectPlan;

  return (
    <article
      className="flex min-h-[300px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] shadow-sm"
      data-product-store-card="global-v1"
      data-product-store-card-family="commercial-v2"
      data-commercial-product-card="customer-v2"
    >
      <ProductStoreMedia
        product={product}
        className={`${STORE_MEDIA_ASPECT_CLASS} bg-gradient-to-br from-[#F6F7FF] via-[#F0EAFE] to-white`}
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <AipifyIconTile icon={icon} size={20} variant="compact" />
          <div className="min-w-0 space-y-1">
            <h2 className="break-words text-base font-semibold tracking-tight text-[var(--app-text)]">
              <Link href={detailsHref} className={`hover:underline ${AppPremiumShell.focusRing}`}>{title}</Link>
            </h2>
            <CatalogAvailabilityBadge product={product} labels={labels} licenseStatus={licenseStatus} />
          </div>
        </div>
        {description ? (
          <p className="text-sm leading-relaxed text-[var(--app-text-muted)] line-clamp-4">{description}</p>
        ) : null}
        {benefits.length > 0 ? (
          <ul className="space-y-2">
            {[...new Set(benefits)].slice(0, 3).map((benefit) => {
              const titlePart = benefit.split(/\s+[—–-]\s+/)[0] ?? benefit;
              return (
                <li key={benefit} className="flex items-start gap-2 text-sm text-[var(--app-text-muted)]">
                  <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} tone="success" size={16} className="mt-0.5 shrink-0" />
                  <span className="min-w-0 break-words">{titlePart}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
        {product.dependsOnProductKeys.length > 0 ? (
          <p className="text-xs text-[var(--app-text-muted)]">
            {labels.requiresProduct}: {product.dependsOnProductKeys.map((key) => resolveDependencyProductLabel(key, labels)).join(", ")}
          </p>
        ) : null}
        <div className="mt-auto space-y-3 pt-2">
          {lifetime ? (
            <p className="text-sm font-medium">{labels.stateLifetime}</p>
          ) : displayedPrice && priceText ? (
            <div className="break-words">
              <p className="text-xl font-semibold tabular-nums text-[var(--app-text)]">
                {multiPrice ? `${labels.priceFrom} ${priceText}` : priceText}
              </p>
              <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                {catalogIntervalLabel(displayedPrice.interval, labels)}
                {displayedPrice.tax === "exclusive"
                  ? ` · ${labels.taxExclusive}`
                  : displayedPrice.tax === "inclusive"
                    ? ` · ${labels.taxInclusive}`
                    : ""}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[var(--app-text-muted)]">
              {showPlans ? labels.pricingHeading : labels.priceUnavailable}
            </p>
          )}
          {/* One primary CTA — Open when owned, otherwise sales detail. */}
          {product.state === "active" && product.openHref ? (
            <Link href={product.openHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.open"]} size={16} />
              {labels.openProduct}
            </Link>
          ) : (
            <Link href={detailsHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
              {ctaLabel}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
