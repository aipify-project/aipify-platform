"use client";

import { CatalogPurchaseButton } from "@/components/app/catalog/CatalogPurchaseButton";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogInterval, CatalogPrice, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { Check, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

type CatalogPurchaseModalProps = {
  open: boolean;
  onClose: () => void;
  product: CatalogProduct;
  title: string;
  description: string | null;
  labels: CustomerCatalogLabels;
  locale: string;
  initialInterval: CatalogInterval | null;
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

export function CatalogPurchaseModal({
  open,
  onClose,
  product,
  title,
  description,
  labels,
  locale,
  initialInterval,
}: CatalogPurchaseModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const purchasablePrices = product.prices.filter((price) => Boolean(price.offerId));
  const [selectedOfferId, setSelectedOfferId] = useState<string>(() => {
    const preferred =
      (initialInterval
        ? purchasablePrices.find((price) => price.interval === initialInterval)
        : null) ??
      purchasablePrices.find((price) => price.interval === "one_time") ??
      purchasablePrices.find((price) => price.interval === "month") ??
      purchasablePrices[0] ??
      null;
    return preferred?.offerId ?? "";
  });
  const [accepted, setAccepted] = useState(false);

  const selected =
    purchasablePrices.find((price) => price.offerId === selectedOfferId) ?? purchasablePrices[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const root = dialogRef.current;
    const focusable = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute("disabled"));
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    root.addEventListener("keydown", onTab);
    return () => root.removeEventListener("keydown", onTab);
  }, [open]);

  if (!open) return null;

  const selectedFormatted = selected ? formatPrice(selected, locale) : null;
  const previewFeatures = product.features.slice(0, 8);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <button
        type="button"
        aria-label={labels.closePurchase}
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[100dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] shadow-[var(--app-shadow-card)] sm:max-h-[90vh] sm:rounded-[var(--app-radius-lg)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.purchaseDialogTitle}
            </p>
            <h2 id={titleId} className="mt-0.5 truncate text-lg font-semibold text-[var(--app-text)]">
              {title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--app-radius-md)] text-[var(--app-text-muted)] hover:bg-[var(--app-soft-surface)] hover:text-[var(--app-text)] ${AppPremiumShell.focusRing}`}
            aria-label={labels.closePurchase}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          <div className="overflow-hidden rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)]">
            <div className="relative aspect-video w-full">
              {product.imagePath ? (
                <Image
                  src={product.imagePath}
                  alt={title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 672px) 100vw, 672px"
                />
              ) : (
                <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--app-soft-surface),var(--app-card))]" aria-hidden />
              )}
            </div>
          </div>

          {description ? (
            <p className="text-sm leading-relaxed text-[var(--app-text-muted)]">{description}</p>
          ) : null}

          {previewFeatures.length > 0 ? (
            <div>
              <p className="text-sm font-medium text-[var(--app-text)]">{labels.includedHeading}</p>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {previewFeatures.map((feature) => (
                  <li key={feature} className="flex gap-2 text-sm text-[var(--app-text-muted)]">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden strokeWidth={2.5} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <p className="text-sm font-medium text-[var(--app-text)]">{labels.selectPlan}</p>
            <div className="mt-2 grid gap-2" role="radiogroup" aria-label={labels.selectPlan}>
              {purchasablePrices.map((price) => {
                const selectedPlan = price.offerId === selected?.offerId;
                const amount = formatPrice(price, locale);
                return (
                  <button
                    key={price.offerId}
                    type="button"
                    role="radio"
                    aria-checked={selectedPlan}
                    onClick={() => setSelectedOfferId(price.offerId ?? "")}
                    className={`flex items-center justify-between gap-3 rounded-[var(--app-radius-md)] border px-3 py-3 text-left ${AppPremiumShell.focusRing} ${
                      selectedPlan
                        ? "border-emerald-600 bg-emerald-50/60"
                        : "border-[var(--app-border)] bg-[var(--app-card)] hover:border-[var(--app-primary)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--app-text)]">
                        {price.interval === "one_time"
                          ? labels.oneTime
                          : price.interval === "year"
                            ? labels.yearly
                            : labels.monthly}
                      </p>
                      <p className="text-xs text-[var(--app-text-muted)]">
                        {labels.taxExclusive}
                        {price.interval === "one_time"
                          ? ` · ${labels.perWebsite}`
                          : ` · ${labels.noCommitment}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-base font-semibold text-[var(--app-text)]">{amount}</p>
                      {selectedPlan ? (
                        <Check className="size-4 text-emerald-600" aria-hidden strokeWidth={2.5} />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
              {labels.orderSummary}
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <p className="text-sm text-[var(--app-text)]">{title}</p>
              <p className="text-sm font-semibold text-[var(--app-text)]">{selectedFormatted}</p>
            </div>
            <p className="mt-1 text-xs text-[var(--app-text-muted)]">
              {selected?.interval === "one_time"
                ? `${labels.oneTime} · ${labels.perWebsite}`
                : selected?.interval === "year"
                  ? labels.perYear
                  : labels.perMonth}{" "}
              · {labels.taxExclusive}
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm text-[var(--app-text)]">
            <input
              type="checkbox"
              className="mt-1 size-4 rounded border-[var(--app-border)]"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span>
              {labels.acceptTerms}{" "}
              <Link href="/legal/terms" className="font-medium text-[var(--app-primary)] underline-offset-2 hover:underline">
                {labels.termsLinkLabel}
              </Link>
            </span>
          </label>
        </div>

        <div className="border-t border-[var(--app-border)] px-4 py-3 sm:px-5">
          {selected?.offerId && accepted ? (
            <CatalogPurchaseButton
              offerId={selected.offerId}
              label={labels.continueToPayment}
              pendingLabel={labels.purchasePending}
              errorLabel={labels.purchaseError}
            />
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-md)] bg-[var(--app-primary)] px-4 text-sm font-medium text-white opacity-50"
            >
              {labels.continueToPayment}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
