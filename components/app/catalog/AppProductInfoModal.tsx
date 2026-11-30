"use client";

/**
 * Same-page product info modal for the APP store card.
 * Focus trap / Escape / return focus via native dialog.
 */

import {
  APP_STORE_BRAND_LOGO_SRC,
  resolveAppStoreHeroSrc,
} from "@/lib/app-portal/customer-catalog/brand-assets";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { Check, X } from "lucide-react";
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
};

export type AppProductInfoModalProps = {
  open: boolean;
  onClose: () => void;
  product: CatalogProduct;
  title: string;
  description: string | null;
  benefits?: string[];
  labels: AppProductInfoModalLabels;
  onBuy?: () => void;
};

export function AppProductInfoModal({
  open,
  onClose,
  product,
  title,
  description,
  benefits,
  labels,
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
      className="fixed inset-0 z-50 m-auto max-h-[min(90vh,720px)] w-[min(92vw,560px)] overflow-hidden rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-white p-0 shadow-xl open:flex open:flex-col backdrop:bg-slate-900/40"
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
            sizes="560px"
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
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--app-primary)]"
                    strokeWidth={2.5}
                  />
                  <span>{feature}</span>
                </li>
              ))}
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
              className={`inline-flex min-h-10 items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
            >
              {labels.startPurchase}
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
