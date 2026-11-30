"use client";

/**
 * Same-page product info modal for the APP store card.
 * Focus trap / Escape / return focus via native dialog.
 * V7: packages, prerequisites, lifetime — same visual family, not a redesign.
 */

import {
  APP_STORE_BRAND_LOGO_SRC,
  resolveAppStoreHeroSrc,
} from "@/lib/app-portal/customer-catalog/brand-assets";
import type { CatalogPrice, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { Check, Package, ShieldCheck, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

export type AppProductInfoModalLabels = {
  productInfo: string;
  closePurchase: string;
  includedHeading: string;
  manageProduct: string;
  openProduct: string;
  startPurchase: string;
  purchaseClosed: string;
  pricingHeading: string;
  selectPlan: string;
  taxExclusive: string;
  requiresProduct: string;
  stateLifetime: string;
  perMonth: string;
  perYear: string;
  oneTime: string;
};

export type AppProductInfoModalProps = {
  open: boolean;
  onClose: () => void;
  product: CatalogProduct;
  title: string;
  description: string | null;
  benefits?: string[];
  labels: AppProductInfoModalLabels;
  locale: string;
  dependencyLabel?: (productKey: string) => string;
  onBuy?: () => void;
};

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

function intervalSuffix(price: CatalogPrice, labels: AppProductInfoModalLabels): string {
  if (price.interval === "month") return labels.perMonth;
  if (price.interval === "year") return labels.perYear;
  if (price.interval === "one_time") return labels.oneTime;
  return "";
}

export function AppProductInfoModal({
  open,
  onClose,
  product,
  title,
  description,
  benefits,
  labels,
  locale,
  dependencyLabel,
  onBuy,
}: AppProductInfoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [heroFailed, setHeroFailed] = useState(false);
  const canPurchase =
    product.checkoutEnabled && product.prices.some((price) => Boolean(price.offerId));
  const heroSrc = resolveAppStoreHeroSrc({
    productId: product.id,
    imagePath: product.imagePath,
  });
  const displayBenefits =
    (benefits && benefits.length > 0 ? benefits : product.features).slice(0, 12);
  const publishedPrices = product.prices.filter((price) => Boolean(price.offerId) || price.amount > 0);
  const dependencies = product.dependsOnProductKeys ?? [];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    setHeroFailed(false);
  }, [product.id, product.imagePath]);

  if (!open) return null;

  const showLogo = !heroSrc || heroFailed;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-auto max-h-[min(92vh,820px)] w-[min(94vw,640px)] overflow-hidden rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-white p-0 shadow-xl open:flex open:flex-col backdrop:bg-slate-900/40"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="relative aspect-video w-full shrink-0 bg-[linear-gradient(145deg,#F5F3FF_0%,#FAF5FF_45%,#F8FAFC_100%)]">
        {!showLogo && heroSrc ? (
          <Image
            src={heroSrc}
            alt={title}
            fill
            className="object-cover"
            sizes="640px"
            onError={() => setHeroFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-10">
            <Image
              src={APP_STORE_BRAND_LOGO_SRC}
              alt=""
              width={200}
              height={54}
              className="h-12 w-auto max-w-[70%] object-contain"
              aria-hidden
            />
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full bg-white/90 text-[var(--app-text)] shadow-sm ${AppPremiumShell.focusRing}`}
          aria-label={labels.closePurchase}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
          {labels.productInfo}
        </p>
        <h2 id={titleId} className="mt-1 text-lg font-semibold tracking-tight text-[var(--app-text)]">
          {title}
        </h2>
        {product.lifetime && product.state === "active" ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <Check className="size-4 shrink-0" aria-hidden strokeWidth={2.5} />
            {labels.stateLifetime}
          </p>
        ) : null}
        {description ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--app-text-muted)]">{description}</p>
        ) : null}

        {displayBenefits.length > 0 ? (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-[var(--app-text)]">{labels.includedHeading}</h3>
            <ul className="mt-2 space-y-2 text-sm text-[var(--app-text-muted)]">
              {displayBenefits.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check
                    aria-hidden
                    className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                    strokeWidth={2.5}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {dependencies.length > 0 ? (
          <div className="mt-5">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--app-text)]">
              <ShieldCheck className="size-4 text-[var(--app-primary)]" aria-hidden />
              {labels.requiresProduct}
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-[var(--app-text-muted)]">
              {dependencies.map((key) => (
                <li key={key}>{dependencyLabel ? dependencyLabel(key) : key}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {publishedPrices.length > 0 ? (
          <div className="mt-5">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--app-text)]">
              <Package className="size-4 text-[var(--app-primary)]" aria-hidden />
              {labels.pricingHeading}
            </h3>
            <ul className="mt-2 space-y-2" aria-label={labels.selectPlan}>
              {publishedPrices.map((price, index) => {
                const formatted = formatPrice(price, locale);
                const selected =
                  publishedPrices.length === 1 ||
                  (product.state === "active" && index === 0);
                return (
                  <li
                    key={price.offerId ?? `${price.interval}-${price.amount}-${price.currency}`}
                    className={`flex items-center justify-between gap-3 rounded-[var(--app-radius-md)] bg-white px-3 py-2.5 text-sm ${
                      selected
                        ? "border-2 border-[#16954B]"
                        : "border border-[var(--app-border)] bg-[var(--app-soft-surface)]"
                    }`}
                    aria-current={selected ? "true" : undefined}
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--app-text)]">
                      {selected ? (
                        <Check
                          aria-hidden
                          className="size-3.5 shrink-0 text-[#16954B]"
                          strokeWidth={2.5}
                        />
                      ) : null}
                      {formatted ?? "—"}
                      {formatted ? (
                        <span className="ml-1 font-normal text-[var(--app-text-muted)]">
                          {intervalSuffix(price, labels)}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs text-[var(--app-text-muted)]">{labels.taxExclusive}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2">
          {product.openHref ? (
            <Link
              href={product.openHref}
              className={`inline-flex min-h-10 items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
              onClick={onClose}
            >
              {product.state === "active" ? labels.manageProduct : labels.openProduct}
            </Link>
          ) : canPurchase && onBuy ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBuy();
              }}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              <Package className="size-4" aria-hidden />
              {labels.selectPlan}
            </button>
          ) : (
            <p className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-2.5 text-center text-sm text-[var(--app-text-muted)]">
              {labels.purchaseClosed}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex min-h-10 items-center justify-center rounded-[var(--app-radius-md)] border border-[var(--app-border)] px-4 text-sm font-medium text-[var(--app-text)] ${AppPremiumShell.focusRing}`}
          >
            {labels.closePurchase}
          </button>
        </div>
      </div>
    </dialog>
  );
}
