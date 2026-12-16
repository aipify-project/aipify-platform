import Link from "next/link";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { catalogIntervalLabel, catalogProductStatus, formatCatalogPrice } from "@/lib/app-portal/customer-catalog/presentation";
import { resolveDependencyProductLabel } from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS, resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";

const actionClass = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${AppPremiumShell.focusRing}`;
const primaryClass = `${actionClass} bg-[var(--app-primary)] text-white hover:opacity-95`;
const secondaryClass = `${actionClass} border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-text)] hover:bg-[var(--app-soft-surface)]`;

type Props = {
  product: CatalogProduct;
  title: string;
  description: string | null;
  benefits: string[];
  labels: CustomerCatalogLabels;
  locale: string;
  interval: CatalogInterval | null;
  detailsHref: string;
  pricingHref: string;
};

/**
 * Premium Enterprise APP Product Store card.
 * Shared commercial-v2 family with seller CommercialProductCard — lilac/white,
 * prominent price, aligned CTAs, Lucide/Aipify icons. Fail-closed purchase CTAs.
 */
export function AppProductStoreCard({
  product, title, description, benefits, labels, locale, interval, detailsHref, pricingHref,
}: Props) {
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  const preferredInterval = interval ?? "month";
  const priceOptions = product.prices.filter((price) => price.interval === preferredInterval);
  const pool = priceOptions.length > 0 ? priceOptions : product.prices;
  const sorted = [...pool].sort((a, b) => a.amount - b.amount);
  const displayedPrice = sorted[0] ?? null;
  const multiPrice = sorted.length > 1;
  const priceText = displayedPrice
    ? formatCatalogPrice(displayedPrice.amount, displayedPrice.currency, locale)
    : null;
  const lifetime = product.state === "active" && product.lifetime;
  const showPlans = product.prices.length > 1 || Boolean(product.plans?.length);

  return (
    <article
      className="flex min-h-[300px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] shadow-sm"
      data-product-store-card="global-v1"
      data-product-store-card-family="commercial-v2"
      data-commercial-product-card="customer-v2"
    >
      <ProductStoreMedia product={product} className="aspect-video max-h-44 bg-gradient-to-br from-[#F6F7FF] via-[#F0EAFE] to-white" />
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <AipifyIconTile icon={icon} size={20} variant="compact" />
          <div className="min-w-0 space-y-1">
            <h2 className="break-words text-base font-semibold tracking-tight text-[var(--app-text)]">
              <Link href={detailsHref} className={`hover:underline ${AppPremiumShell.focusRing}`}>{title}</Link>
            </h2>
            <AipifyStatusBadge {...catalogProductStatus(product, labels)} />
          </div>
        </div>
        {description ? (
          <p className="text-sm leading-relaxed text-[var(--app-text-muted)] line-clamp-2">{description}</p>
        ) : null}
        {benefits.length > 0 ? (
          <ul className="space-y-2">
            {[...new Set(benefits)].slice(0, 3).map((benefit) => (
              <li key={benefit} className="flex items-start gap-2 text-sm text-[var(--app-text-muted)]">
                <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} tone="success" size={16} className="mt-0.5 shrink-0" />
                <span className="min-w-0 break-words">{benefit}</span>
              </li>
            ))}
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
          {product.openHref ? (
            <Link href={product.openHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.manage"]} size={16} />
              {labels.manageProduct}
            </Link>
          ) : product.checkoutEnabled && product.prices.some((price) => price.offerId) ? (
            <Link href={pricingHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
              {labels.selectPlan}
            </Link>
          ) : product.state === "coming_later" ? (
            <Link href={pricingHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.info"]} size={16} />
              {labels.seePricesAndInfo}
            </Link>
          ) : product.id === "design_pack" && product.state === "not_licensed" ? (
            <Link href={detailsHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.design_pack"]} size={16} />
              {labels.seeDesignPack}
            </Link>
          ) : product.state === "not_licensed" && product.prices.length > 0 ? (
            <Link href={pricingHref} className={primaryClass}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} />
              {labels.pricingHeading}
            </Link>
          ) : product.state === "not_licensed" ? (
            <p className="text-sm text-[var(--app-text-muted)]">{labels.purchaseClosed}</p>
          ) : null}
          {product.openHref && showPlans && !lifetime ? (
            <Link href={pricingHref} className={secondaryClass}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.upgrade"]} size={16} />
              {labels.pricingHeading}
            </Link>
          ) : null}
          <Link href={detailsHref} className={secondaryClass}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["action.info"]} size={16} />
            {labels.productInfo}
          </Link>
        </div>
      </div>
    </article>
  );
}
