"use client";

/**
 * Reusable APP product store card — approved visual standard (V24).
 * One composition for all catalog products; no bespoke per-product layouts.
 */

import type {
  CatalogInterval,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
} from "@/lib/app-portal/customer-catalog/model";
import {
  APP_STORE_BRAND_LOGO_SRC,
  resolveAppStoreHeroSrc,
} from "@/lib/app-portal/customer-catalog/brand-assets";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { Check, CircleHelp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

/** Alias for callers/tests that still import the card-local fallback name. */
export const AIPIFY_PRODUCT_CARD_LOGO_FALLBACK = APP_STORE_BRAND_LOGO_SRC;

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

function stateLabel(
  state: CatalogProductState,
  lifetime: boolean,
  labels: CustomerCatalogLabels,
): string {
  if (state === "active" && lifetime) return labels.stateLifetime;
  if (state === "active") return labels.stateActive;
  if (state === "not_licensed") return labels.stateNotLicensed;
  if (state === "coming_later") return labels.stateComingLater;
  return labels.stateUnknown;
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

export type AppProductStoreCardProps = {
  product: CatalogProduct;
  title: string;
  description: string | null;
  benefits: string[];
  labels: CustomerCatalogLabels;
  locale: string;
  interval?: CatalogInterval | null;
  onStartPurchase: () => void;
  onOpenInfo: () => void;
};

export function AppProductStoreCard({
  product,
  title,
  description,
  benefits,
  labels,
  locale,
  interval = null,
  onStartPurchase,
  onOpenInfo,
}: AppProductStoreCardProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const heroSrc = resolveAppStoreHeroSrc({
    productId: product.id,
    imagePath: product.imagePath,
  });
  const showProductHero = Boolean(heroSrc) && !heroFailed;
  const visibleBenefits = benefits.slice(0, 5);
  const oneTimePrice = priceForInterval(product, "one_time");
  const monthPrice = priceForInterval(product, "month");
  const yearPrice = priceForInterval(product, "year");
  const preferredInterval: CatalogInterval =
    oneTimePrice && !monthPrice && !yearPrice
      ? "one_time"
      : interval === "year"
        ? "year"
        : interval === "one_time"
          ? "one_time"
          : "month";
  const selectedPrice =
    preferredInterval === "one_time"
      ? oneTimePrice ?? monthPrice ?? yearPrice
      : preferredInterval === "year"
        ? yearPrice ?? monthPrice ?? oneTimePrice
        : monthPrice ?? yearPrice ?? oneTimePrice;
  const selectedFormatted = selectedPrice ? formatPrice(selectedPrice, locale) : null;
  const intervalCaption =
    selectedPrice?.interval === "one_time"
      ? `${labels.oneTime} · ${labels.perWebsite}`
      : selectedPrice?.interval === "year"
        ? labels.perYear
        : labels.perMonth;
  const canPurchase =
    product.checkoutEnabled && product.prices.some((price) => Boolean(price.offerId));
  const showLifetimeNoRenewal = product.state === "active" && product.lifetime;

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-white shadow-[var(--app-shadow-card)]"
      data-product-store-card="v24"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[linear-gradient(145deg,#F5F3FF_0%,#FAF5FF_45%,#F8FAFC_100%)]">
        {showProductHero && heroSrc ? (
          <Image
            src={heroSrc}
            alt={title}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
            onError={() => setHeroFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <Image
              src={APP_STORE_BRAND_LOGO_SRC}
              alt=""
              width={220}
              height={60}
              className="h-12 w-auto max-w-[70%] object-contain"
              aria-hidden
            />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--app-text)]">{title}</h2>
        <div className="mt-1.5">
          <LicenseStatus state={product.state} lifetime={product.lifetime} labels={labels} />
        </div>

        {description ? (
          <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-[var(--app-text-muted)]">
            {description}
          </p>
        ) : (
          <div className="mt-2 min-h-[2.5rem]" aria-hidden />
        )}

        <div className="mt-3 h-px w-full bg-[var(--app-border)]" aria-hidden />

        {visibleBenefits.length > 0 ? (
          <ul className="mt-3 min-h-[5.5rem] space-y-1.5 text-sm text-[var(--app-text-muted)]">
            {visibleBenefits.map((feature) => (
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
        ) : (
          <div className="mt-3 min-h-[5.5rem]" aria-hidden />
        )}

        {product.dependsOnProductKeys.length > 0 ? (
          <p className="mt-2 text-xs text-[var(--app-text-muted)]">
            {labels.requiresProduct}: {product.dependsOnProductKeys.join(", ")}
          </p>
        ) : null}

        <div className="mt-4 min-h-[3.5rem]">
          {showLifetimeNoRenewal ? (
            <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2.5 text-sm text-[var(--app-text-muted)]">
              {labels.stateLifetime}
            </p>
          ) : selectedFormatted && selectedPrice ? (
            <div className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2.5">
              <p className="text-lg font-semibold tracking-tight text-[var(--app-text)]">
                {selectedFormatted}
              </p>
              <p className="text-xs text-[var(--app-text-muted)]">
                {intervalCaption} · {labels.taxExclusive}
              </p>
            </div>
          ) : product.state === "active" ? null : (
            <p className="rounded-[var(--app-radius-md)] border border-dashed border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-3 text-sm text-[var(--app-text-muted)]">
              {labels.priceUnavailable}
            </p>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-5">
          {product.openHref ? (
            <Link
              href={product.openHref}
              className={`inline-flex min-h-10 w-full items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              {product.state === "active" ? labels.manageProduct : labels.openProduct}
            </Link>
          ) : canPurchase ? (
            <button
              type="button"
              onClick={onStartPurchase}
              className={`inline-flex min-h-10 w-full items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              {labels.startPurchase}
            </button>
          ) : product.state === "unknown" ? (
            <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-center text-sm text-[var(--app-text-muted)]">
              {labels.stateUnknown}
            </p>
          ) : (
            <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-center text-sm text-[var(--app-text-muted)]">
              {labels.purchaseClosed}
            </p>
          )}
          <button
            type="button"
            onClick={onOpenInfo}
            className={`inline-flex min-h-10 w-full items-center justify-center rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-white px-4 text-sm font-medium text-[var(--app-text)] hover:bg-[var(--app-soft-surface)] ${AppPremiumShell.focusRing}`}
          >
            {labels.productInfo}
          </button>
        </div>
      </div>
    </article>
  );
}
