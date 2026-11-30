"use client";

/**
 * Reusable APP product store card — global branded design (design-system addendum).
 * One composition for all catalog products; no photographic heroes in this APP variant.
 */

import type {
  CatalogInterval,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
} from "@/lib/app-portal/customer-catalog/model";
import { APP_STORE_BRAND_LOGO_SRC } from "@/lib/app-portal/customer-catalog/brand-assets";
import {
  resolveAppStoreProductIconKind,
  type AppStoreProductIconKind,
} from "@/lib/app-portal/customer-catalog/product-card-icons";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { resolveDependencyProductLabel } from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import {
  Building2,
  Check,
  CircleHelp,
  Coins,
  ExternalLink,
  Info,
  Monitor,
  Package,
  Palette,
  BarChart3,
  Settings2,
  Clock3,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** Alias for callers/tests that still import the card-local fallback name. */
export const AIPIFY_PRODUCT_CARD_LOGO_FALLBACK = APP_STORE_BRAND_LOGO_SRC;

const HEADER_HEIGHT_PX = 112;
const LOGO_MAX_WIDTH_PX = 190;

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

function ProductGlyph({ kind }: { kind: AppStoreProductIconKind }) {
  const className = "size-5 text-[var(--app-primary)]";
  if (kind === "monitor") return <Monitor className={className} aria-hidden strokeWidth={2} />;
  if (kind === "building") return <Building2 className={className} aria-hidden strokeWidth={2} />;
  if (kind === "chart") return <BarChart3 className={className} aria-hidden strokeWidth={2} />;
  if (kind === "palette") return <Palette className={className} aria-hidden strokeWidth={2} />;
  return <Package className={className} aria-hidden strokeWidth={2} />;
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
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#16954B]">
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
  // No status dots — text (+ optional icon) only.
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--app-text-muted)]">
      {label}
    </span>
  );
}

function BenefitRow({ text }: { text: string }) {
  return (
    <li className="flex gap-2.5">
      <span
        className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] bg-[#16954B]"
        aria-hidden
      >
        <Check className="size-2.5 text-white" strokeWidth={3} />
      </span>
      <span className="text-sm leading-snug text-[var(--app-text-muted)]">{text}</span>
    </li>
  );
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
  const iconKind = resolveAppStoreProductIconKind(product);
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
  const primaryActionable = Boolean(product.openHref) || canPurchase;

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-[12px] border border-[var(--app-border)] bg-white shadow-[var(--app-shadow-card)]"
      data-product-store-card="global-v1"
      data-product-store-card-legacy="v24"
    >
      <div
        className="relative flex w-full items-center justify-center overflow-hidden bg-[linear-gradient(145deg,#F0E9FC_0%,#EEEAFE_42%,#F8FAFC_100%)]"
        style={{ height: HEADER_HEIGHT_PX }}
        data-store-card-header
      >
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 opacity-40"
          style={{
            background:
              "radial-gradient(120% 80% at 50% 120%, rgba(115,87,232,0.18) 0%, transparent 70%)",
          }}
          aria-hidden
        />
        <Image
          src={APP_STORE_BRAND_LOGO_SRC}
          alt=""
          width={LOGO_MAX_WIDTH_PX}
          height={52}
          className="relative z-[1] h-auto w-[55%] max-w-[190px] object-contain"
          aria-hidden
          priority={false}
        />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#F0E9FC]">
            <ProductGlyph kind={iconKind} />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold tracking-tight text-[var(--app-text)]">{title}</h2>
            <LicenseStatus state={product.state} lifetime={product.lifetime} labels={labels} />
          </div>
        </div>

        {description ? (
          <p className="mt-3 flex-none text-sm leading-relaxed text-[var(--app-text-muted)]">
            {description}
          </p>
        ) : (
          <div className="mt-3 min-h-[1.25rem]" aria-hidden />
        )}

        {visibleBenefits.length > 0 ? (
          <ul className="mt-3 flex-1 space-y-2">
            {visibleBenefits.map((feature) => (
              <BenefitRow key={feature} text={feature} />
            ))}
          </ul>
        ) : (
          <div className="mt-3 flex-1" aria-hidden />
        )}

        {product.dependsOnProductKeys.length > 0 ? (
          <p className="mt-2 text-xs text-[var(--app-text-muted)]">
            {labels.requiresProduct}:{" "}
            {product.dependsOnProductKeys
              .map((key) => resolveDependencyProductLabel(key, labels))
              .join(", ")}
          </p>
        ) : null}

        <div className="mt-4 min-h-[3.75rem]">
          {showLifetimeNoRenewal ? (
            <p className="inline-flex w-full items-center gap-2 rounded-full border border-[var(--app-border)] bg-[#F5F3FF] px-3 py-2.5 text-sm text-[var(--app-text-muted)]">
              <Info className="size-4 shrink-0 text-[var(--app-primary)]" aria-hidden />
              {labels.stateLifetime}
            </p>
          ) : selectedFormatted && selectedPrice ? (
            <div className="inline-flex w-full items-start gap-2 rounded-full border border-[var(--app-border)] bg-[#F5F3FF] px-3 py-2.5">
              <Coins className="mt-0.5 size-4 shrink-0 text-[var(--app-primary)]" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm font-semibold tracking-tight text-[var(--app-text)]">
                  {selectedFormatted}
                  <span className="font-medium text-[var(--app-text-muted)]">
                    {" "}
                    {intervalCaption}
                  </span>
                </p>
                <p className="text-xs text-[var(--app-text-muted)]">{labels.taxExclusive}</p>
              </div>
            </div>
          ) : product.state === "active" ? null : (
            <p className="inline-flex w-full items-center gap-2 rounded-full border border-dashed border-[var(--app-border)] bg-[#F5F3FF] px-3 py-2.5 text-sm text-[var(--app-text-muted)]">
              <Clock3 className="size-4 shrink-0" aria-hidden />
              {labels.priceUnavailable}
            </p>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-4">
          {product.openHref ? (
            <Link
              href={product.openHref}
              className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              <Settings2 className="size-4 shrink-0" aria-hidden />
              {product.state === "active" ? labels.manageProduct : labels.openProduct}
            </Link>
          ) : canPurchase ? (
            <button
              type="button"
              onClick={onStartPurchase}
              className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              {labels.startPurchase}
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-10 w-full cursor-not-allowed items-center justify-center gap-2 rounded-[10px] bg-[var(--app-soft-surface)] px-4 text-sm font-medium text-[var(--app-text-muted)] opacity-80"
              title={
                product.state === "unknown"
                  ? labels.stateUnknown
                  : product.state === "not_licensed"
                    ? labels.stateNotLicensed
                    : labels.purchaseClosed
              }
            >
              {product.state === "unknown"
                ? labels.stateUnknown
                : product.state === "coming_later"
                  ? labels.stateComingLater
                  : labels.purchaseClosed}
            </button>
          )}
          {!primaryActionable && product.state !== "active" ? (
            <p className="text-center text-xs text-[var(--app-text-muted)]">{labels.purchaseClosed}</p>
          ) : null}
          <button
            type="button"
            onClick={onOpenInfo}
            className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--app-border)] bg-white px-4 text-sm font-medium text-[var(--app-text)] hover:bg-[var(--app-soft-surface)] ${AppPremiumShell.focusRing}`}
          >
            <ExternalLink className="size-4 shrink-0" aria-hidden />
            {labels.productInfo}
          </button>
        </div>
      </div>
    </article>
  );
}
